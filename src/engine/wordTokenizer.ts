import type { WordToken } from '../types';

/**
 * Normalizes a word for speech-to-script matching:
 * lowercase, fold diacritics (café -> cafe), strip punctuation, keep letters & digits.
 */
export function normalizeWord(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

const CUE_REGEX = /(\[[^\]\r\n]{1,40}\])/g;

/**
 * Tokenizes a script into renderable tokens (words, whitespace, newlines, and [CUES]).
 * Speakable words receive sequential `wordIndex` values (0..N-1).
 * Uses Intl.Segmenter for proper Unicode / CJK word boundaries.
 */
export function tokenizeScript(text: string, lang = 'en-US'): {
  tokens: WordToken[];
  speakableWords: string[];
} {
  const tokens: WordToken[] = [];
  const speakableWords: string[] = [];

  const segmenter =
    typeof Intl !== 'undefined' && 'Segmenter' in Intl
      ? new Intl.Segmenter(lang, { granularity: 'word' })
      : null;

  // Split by newlines first so paragraph breaks are preserved cleanly
  const lines = text.split(/\r?\n/);

  lines.forEach((line, lineIdx) => {
    if (line.length > 0) {
      // Split out bracketed stage cues like [PAUSE] or [SMILE]
      const parts = line.split(CUE_REGEX);

      for (const part of parts) {
        if (!part) continue;

        if (part.startsWith('[') && part.endsWith(']') && part.length <= 40) {
          tokens.push({
            wordIndex: -1,
            text: part,
            normalized: '',
            isWord: false,
            isNewline: false,
            isCue: true,
          });
          continue;
        }

        if (segmenter) {
          for (const seg of segmenter.segment(part)) {
            const normalized = seg.isWordLike ? normalizeWord(seg.segment) : '';
            if (seg.isWordLike && normalized.length > 0) {
              const wordIndex = speakableWords.length;
              speakableWords.push(normalized);
              tokens.push({
                wordIndex,
                text: seg.segment,
                normalized,
                isWord: true,
                isNewline: false,
                isCue: false,
              });
            } else {
              tokens.push({
                wordIndex: -1,
                text: seg.segment,
                normalized: '',
                isWord: false,
                isNewline: false,
                isCue: false,
              });
            }
          }
        } else {
          // Fallback regex tokenizer
          const fallbackParts = part.split(/(\s+)/);
          for (const piece of fallbackParts) {
            if (!piece) continue;
            const normalized = normalizeWord(piece);
            if (normalized.length > 0) {
              const wordIndex = speakableWords.length;
              speakableWords.push(normalized);
              tokens.push({
                wordIndex,
                text: piece,
                normalized,
                isWord: true,
                isNewline: false,
                isCue: false,
              });
            } else {
              tokens.push({
                wordIndex: -1,
                text: piece,
                normalized: '',
                isWord: false,
                isNewline: false,
                isCue: false,
              });
            }
          }
        }
      }
    }

    if (lineIdx < lines.length - 1) {
      tokens.push({
        wordIndex: -1,
        text: '\n',
        normalized: '',
        isWord: false,
        isNewline: true,
        isCue: false,
      });
    }
  });

  return { tokens, speakableWords };
}

/**
 * Tokenizes a live speech transcript snippet into normalized words.
 */
export function tokenizeTranscript(transcript: string, lang = 'en-US'): string[] {
  const { speakableWords } = tokenizeScript(transcript, lang);
  return speakableWords;
}

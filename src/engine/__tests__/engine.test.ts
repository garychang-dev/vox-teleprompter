import { describe, expect, it } from 'vitest';
import { normalizeWord, tokenizeScript, tokenizeTranscript } from '../wordTokenizer';
import { advanceWordCursor, editDistance, wordsMatch } from '../fuzzyMatcher';
import { detectScriptLanguage } from '../languageDetector';

describe('wordTokenizer', () => {
  it('normalizes punctuation and diacritics', () => {
    expect(normalizeWord('Café!')).toBe('cafe');
    expect(normalizeWord("don't")).toBe('dont');
    expect(normalizeWord('...Hello,')).toBe('hello');
  });

  it('tokenizes words, preserves newlines, and skips stage cues', () => {
    const { tokens, speakableWords } = tokenizeScript(
      'Hello world!\n[PAUSE]\nNext line.',
      'en-US',
    );
    expect(speakableWords).toEqual(['hello', 'world', 'next', 'line']);
    expect(tokens.some((t) => t.isCue && t.text === '[PAUSE]')).toBe(true);
    expect(tokens.filter((t) => t.isNewline).length).toBe(2);
  });

  it('handles Japanese text via Intl.Segmenter', () => {
    const { speakableWords } = tokenizeScript('こんにちは世界', 'ja-JP');
    expect(speakableWords.length).toBeGreaterThan(0);
  });
});

describe('fuzzyMatcher', () => {
  it('computes edit distance accurately', () => {
    expect(editDistance('scroll', 'scroll')).toBe(0);
    expect(editDistance('scroll', 'scrol')).toBe(1);
    expect(editDistance('teleprompter', 'teleprompt')).toBe(2);
  });

  it('matches exact and slightly misheard words while guarding short words', () => {
    expect(wordsMatch('hello', 'hello')).toBe(true);
    expect(wordsMatch('scrolling', 'scroll')).toBe(true);
    expect(wordsMatch('to', 'do')).toBe(false);
  });

  it('advances smoothly word-by-word through a script', () => {
    const script = tokenizeTranscript(
      'Welcome to Vox Teleprompter today we are testing voice scrolling',
    );
    let cursor = -1;
    cursor = advanceWordCursor(script, cursor, ['welcome', 'to']);
    expect(cursor).toBe(1);

    cursor = advanceWordCursor(script, cursor, ['vox', 'teleprompter']);
    expect(cursor).toBe(3);
  });

  it('recovers when a speaker skips a word or inserts filler words', () => {
    const script = tokenizeTranscript(
      'Welcome to Vox Teleprompter today we are testing voice scrolling',
    );
    // Speaker says "uh um" and skips "today"
    const cursor = advanceWordCursor(script, 3, ['uh', 'um', 'we', 'are', 'testing']);
    expect(cursor).toBe(7);
  });

  it('does not jump wildly ahead on a single short stop-word', () => {
    const script = tokenizeTranscript(
      'First sentence here and then later on we see to the end',
    );
    // Cursor is at 0 ("first"), speaker says "to" randomly
    const cursor = advanceWordCursor(script, 0, ['to']);
    expect(cursor).toBe(0);
  });
});

describe('languageDetector', () => {
  it('detects English, French, Spanish, and Japanese scripts', () => {
    expect(
      detectScriptLanguage(
        'Welcome everyone to today’s presentation about building great browser applications.',
      ).code,
    ).toBe('en-US');

    expect(
      detectScriptLanguage(
        'Bonjour à tous et bienvenue dans cette présentation sur notre nouveau téléprompteur vocal.',
      ).code,
    ).toBe('fr-FR');

    expect(
      detectScriptLanguage(
        'Hola a todos y bienvenidos a esta presentación sobre nuestro nuevo teleprompter con voz.',
      ).code,
    ).toBe('es-ES');

    expect(detectScriptLanguage('こんにちは、テストです。').code).toBe('ja-JP');
  });
});

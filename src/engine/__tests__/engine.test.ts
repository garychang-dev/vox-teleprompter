import { describe, expect, it } from 'vitest';
import { normalizeWord, tokenizeScript, tokenizeTranscript } from '../wordTokenizer';
import { advanceWordCursor, editDistance, VoiceCursorTracker, wordsMatch } from '../fuzzyMatcher';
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

  it('does not skip to a later line with similar words during cumulative interim updates', () => {
    const script = tokenizeTranscript(
      'Today we will build a great product for our users\n' +
        'Tomorrow we will build a great future for our users',
    );
    const tracker = new VoiceCursorTracker();
    let cursor = -1;
    let now = 1000;

    // Simulate realistic cumulative Web Speech API interim updates while reading Line 1
    const updates = [
      'today',
      'today we',
      'today we will',
      'today we will build',
      'today we will build a',
      'today we will build a great',
      'today we will build a great product',
    ];

    for (let i = 0; i < updates.length; i++) {
      now += 250;
      cursor = tracker.update(script, cursor, tokenizeTranscript(updates[i]), {
        isFinal: false,
        now,
      });
      // Cursor must stay strictly on Line 1 (indices 0..6) and never leap to Line 2 (10..19)
      expect(cursor).toBe(i);
    }
  });

  it('does not jump to a later line when already-spoken shared words are re-emitted', () => {
    const script = tokenizeTranscript(
      'When you open the app you will see dashboard\n' +
        'When you close the app you will see summary',
    );
    // Cursor is already at index 6 ("will" on Line 1)
    // STT re-emits the shared phrase "the app you will" without any new word yet
    const cursor = advanceWordCursor(script, 6, ['the', 'app', 'you', 'will']);
    expect(cursor).toBe(6);

    // Next word "see" should advance to index 7 (Line 1), NOT index 16 (Line 2)
    const nextCursor = advanceWordCursor(script, 6, ['the', 'app', 'you', 'will', 'see']);
    expect(nextCursor).toBe(7);
  });

  it('does not jump ahead on a single longer word or common stop-word pair', () => {
    const script = tokenizeTranscript(
      'First we explain the concept clearly in the opening then review architecture later',
    );
    // Cursor at 0 ("first"): saying "architecture" alone (10 words ahead) or "in the" (6 words ahead) must not jump
    expect(advanceWordCursor(script, 0, ['architecture'])).toBe(0);
    expect(advanceWordCursor(script, 0, ['in', 'the'])).toBe(0);
    expect(advanceWordCursor(script, 0, ['clearly'])).toBe(0);
  });

  it('holds back a flickering interim multi-line jump, but catches up on a confirmed intentional skip', () => {
    const script = tokenizeTranscript(
      'Line one introduces the topic cleanly\n' +
        'Line two explains extra background details here\n' +
        'Line three delivers the final conclusion now',
    );
    const tracker = new VoiceCursorTracker();
    // Cursor at end of Line 1 (index 5: "cleanly")
    let cursor = 5;

    // Single flickering interim mentions Line 3 words -> held back (pending confirmation)
    cursor = tracker.update(
      script,
      cursor,
      tokenizeTranscript('line three delivers the final'),
      { isFinal: false, now: 1000 },
    );
    expect(cursor).toBe(5);

    // If the next update actually continues Line 2, the pending jump is cancelled cleanly
    cursor = tracker.update(
      script,
      cursor,
      tokenizeTranscript('line two'),
      { isFinal: false, now: 1300 },
    );
    expect(cursor).toBe(7);

    // Now test an intentional skip from index 5 directly to Line 3 confirmed across two updates
    tracker.reset();
    cursor = 5;
    cursor = tracker.update(
      script,
      cursor,
      tokenizeTranscript('line three delivers the'),
      { isFinal: false, now: 2000 },
    );
    expect(cursor).toBe(5); // Held on first sight

    cursor = tracker.update(
      script,
      cursor,
      tokenizeTranscript('line three delivers the final conclusion'),
      { isFinal: false, now: 2400 },
    );
    // Confirmed on second consecutive update -> catches up to "conclusion"
    expect(cursor).toBe(script.indexOf('conclusion'));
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

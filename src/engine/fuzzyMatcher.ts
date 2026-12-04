/**
 * Bounded Levenshtein edit distance for fuzzy word comparison.
 */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const prev = new Uint16Array(lb + 1);
  const curr = new Uint16Array(lb + 1);

  for (let j = 0; j <= lb; j++) prev[j] = j;

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    prev.set(curr);
  }

  return prev[lb];
}

/**
 * Returns true if two normalized words are a close enough match for live speech tracking.
 */
export function wordsMatch(spoken: string, target: string): boolean {
  if (!spoken || !target) return false;
  if (spoken === target) return true;

  const minLen = Math.min(spoken.length, target.length);
  const maxLen = Math.max(spoken.length, target.length);

  // Short words (1-3 chars) must match exactly to avoid false jumps
  if (minLen <= 3) return false;

  // Prefix tolerance for plurals/verb endings (e.g., "scroll" vs "scrolling")
  if (minLen >= 4 && (spoken.startsWith(target) || target.startsWith(spoken))) {
    if (maxLen - minLen <= 3) return true;
  }

  const dist = editDistance(spoken, target);
  if (maxLen <= 6) return dist <= 1;
  return dist <= 2;
}

const COMMON_STOP_WORDS = new Set([
  // Common English function/filler words
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'can', 'do', 'for',
  'from', 'had', 'has', 'have', 'he', 'her', 'his', 'i', 'if', 'in', 'into',
  'is', 'it', 'its', 'just', 'me', 'my', 'no', 'not', 'of', 'on', 'or', 'our',
  'out', 'she', 'so', 'that', 'the', 'their', 'them', 'then', 'there', 'they',
  'this', 'to', 'uh', 'um', 'up', 'us', 'was', 'we', 'were', 'what', 'when',
  'will', 'with', 'yes', 'you', 'your',
  // Common Japanese particles
  'の', 'は', 'が', 'を', 'に', 'で', 'と', 'も', 'へ', 'か', 'ね', 'よ',
]);

const CJK_REGEX = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

function isDistinctiveWord(word: string): boolean {
  if (!word || COMMON_STOP_WORDS.has(word)) return false;
  if (CJK_REGEX.test(word)) return word.length >= 1;
  return word.length >= 4;
}

/**
 * Returns a positive similarity score if two normalized words match, or 0 otherwise.
 * Exact matches on distinctive content words score highest; fuzzy matches and
 * common stop-words score lower so they cannot overpower strong local anchors.
 */
function wordMatchScore(spoken: string, target: string): number {
  if (!spoken || !target) return 0;

  if (spoken === target) {
    return isDistinctiveWord(target) ? 3.2 : 2.0;
  }

  const minLen = Math.min(spoken.length, target.length);
  const maxLen = Math.max(spoken.length, target.length);
  if (minLen <= 3) return 0;

  if (minLen >= 4 && (spoken.startsWith(target) || target.startsWith(spoken))) {
    if (maxLen - minLen <= 3) {
      return isDistinctiveWord(target) ? 2.4 : 1.5;
    }
  }

  const dist = editDistance(spoken, target);
  if (maxLen <= 6) {
    return dist <= 1 ? 2.1 : 0;
  }
  if (dist === 1) return 2.3;
  if (dist === 2) return 1.6;
  return 0;
}

export interface MatchOptions {
  /** Maximum words ahead of cursor to search (default 18) */
  lookahead?: number;
  /** Maximum words behind cursor to anchor already-spoken words (default 10) */
  lookbehind?: number;
}

export interface MatchAnalysis {
  /** Recommended cursor after applying jump-evidence gates (never moves backward) */
  nextCursor: number;
  /** Script index where the best alignment ended (-1 if no valid alignment) */
  bestEndIdx: number;
  /** Script index where the best alignment started (-1 if no valid alignment) */
  startIdx: number;
  /** Number of unread script words skipped between currentCursor and startIdx */
  skippedWords: number;
  /** Number of matched words inside the winning alignment */
  matchedCount: number;
  /** Number of distinctive (non-stopword) matched words inside the winning alignment */
  distinctiveCount: number;
  /** Composite alignment score after trailing and skip penalties */
  score: number;
}

interface AlignmentCandidate {
  endIdx: number;
  startIdx: number;
  skippedWords: number;
  matchedCount: number;
  distinctiveCount: number;
  rawScore: number;
  totalScore: number;
}

/**
 * Verifies that a forward move has enough evidence for the number of unread
 * script words it would skip over.
 */
function passesSkipGate(candidate: AlignmentCandidate): boolean {
  const { skippedWords, matchedCount, distinctiveCount, totalScore } = candidate;

  if (totalScore <= 0) return false;

  // Immediate continuation (no unread words skipped): snappy 1-word advance
  if (skippedWords === 0) {
    return matchedCount >= 1;
  }

  // Minor slip (1 unread word skipped): require at least 2 matched words
  if (skippedWords === 1) {
    return matchedCount >= 2;
  }

  // Short skip (2-4 unread words): require 2+ matches with at least 1 distinctive word
  if (skippedWords <= 4) {
    return matchedCount >= 2 && distinctiveCount >= 1;
  }

  // Line-scale skip (5-9 unread words): require 3+ matches with at least 2 distinctive words
  if (skippedWords <= 9) {
    return matchedCount >= 3 && distinctiveCount >= 2;
  }

  // Multi-line skip (10+ unread words): require a clear 4+ word phrase with 2+ distinctive words
  return matchedCount >= 4 && distinctiveCount >= 2;
}

/**
 * Two-sided local sequence alignment (Smith-Waterman style) that aligns the recent
 * spoken tail against BOTH already-read words behind the cursor and upcoming words
 * ahead of the cursor.
 *
 * Because already-read words stay anchored to the line you just finished, repeated
 * or similar words on later lines cannot pull the cursor forward prematurely.
 */
export function analyzeWordMatch(
  scriptWords: string[],
  currentCursor: number,
  spokenWords: string[],
  options: MatchOptions = {},
): MatchAnalysis {
  const empty: MatchAnalysis = {
    nextCursor: currentCursor,
    bestEndIdx: -1,
    startIdx: -1,
    skippedWords: 0,
    matchedCount: 0,
    distinctiveCount: 0,
    score: 0,
  };

  if (scriptWords.length === 0 || spokenWords.length === 0) {
    return empty;
  }

  const maxScriptIdx = scriptWords.length - 1;
  if (currentCursor >= maxScriptIdx) {
    return { ...empty, nextCursor: maxScriptIdx };
  }

  const lookahead = options.lookahead ?? 18;
  const lookbehind = options.lookbehind ?? 10;

  // Inspect the most recent spoken tail (up to 12 words) for rich phrase context
  const tail = spokenWords.slice(-12);
  const M = tail.length;

  const windowStart = Math.max(0, currentCursor - lookbehind);
  const windowEnd = Math.min(maxScriptIdx, currentCursor + lookahead);
  const N = windowEnd - windowStart + 1;

  if (N <= 0) return empty;

  // DP tables (size (M+1) x (N+1), flat typed arrays for speed)
  const stride = N + 1;
  const dpScore = new Float64Array((M + 1) * stride);
  const dpStart = new Int32Array((M + 1) * stride);
  const dpMatches = new Uint16Array((M + 1) * stride);
  const dpDistinctive = new Uint16Array((M + 1) * stride);
  dpStart.fill(-1);

  const SPOKEN_GAP_PENALTY = 1.1; // filler/ad-lib word spoken by user
  const SCRIPT_GAP_PENALTY = 1.6; // script word skipped inside a phrase
  const TRAILING_SPOKEN_PENALTY = 1.1; // spoken words after the alignment ends
  const SKIP_WORD_PENALTY = 1.15; // unread script words skipped before alignment starts

  let best: AlignmentCandidate | null = null;

  for (let i = 1; i <= M; i++) {
    const spoken = tail[i - 1];
    const rowOffset = i * stride;
    const prevRowOffset = (i - 1) * stride;

    for (let j = 1; j <= N; j++) {
      const scriptIdx = windowStart + j - 1;
      const target = scriptWords[scriptIdx];
      const mScore = wordMatchScore(spoken, target);

      const idx = rowOffset + j;
      let cellScore = 0;
      let cellStart = -1;
      let cellMatches = 0;
      let cellDistinctive = 0;
      let endedOnMatch = false;

      // 1. Diagonal match
      if (mScore > 0) {
        const diagIdx = prevRowOffset + (j - 1);
        const prevScore = dpScore[diagIdx];
        const isDist = isDistinctiveWord(target) ? 1 : 0;

        if (prevScore > 0) {
          cellScore = prevScore + mScore;
          cellStart = dpStart[diagIdx];
          cellMatches = dpMatches[diagIdx] + 1;
          cellDistinctive = dpDistinctive[diagIdx] + isDist;
        } else {
          cellScore = mScore;
          cellStart = scriptIdx;
          cellMatches = 1;
          cellDistinctive = isDist;
        }
        endedOnMatch = true;
      }

      // 2. Gap in spoken (speaker inserted a filler word)
      const upIdx = prevRowOffset + j;
      if (dpScore[upIdx] > 0) {
        const upScore = dpScore[upIdx] - SPOKEN_GAP_PENALTY;
        if (upScore > cellScore) {
          cellScore = upScore;
          cellStart = dpStart[upIdx];
          cellMatches = dpMatches[upIdx];
          cellDistinctive = dpDistinctive[upIdx];
          endedOnMatch = false;
        }
      }

      // 3. Gap in script (speaker skipped a word in the middle of a phrase)
      const leftIdx = rowOffset + (j - 1);
      if (dpScore[leftIdx] > 0) {
        const leftScore = dpScore[leftIdx] - SCRIPT_GAP_PENALTY;
        if (leftScore > cellScore) {
          cellScore = leftScore;
          cellStart = dpStart[leftIdx];
          cellMatches = dpMatches[leftIdx];
          cellDistinctive = dpDistinctive[leftIdx];
          endedOnMatch = false;
        }
      }

      if (cellScore > 0) {
        dpScore[idx] = cellScore;
        dpStart[idx] = cellStart;
        dpMatches[idx] = cellMatches;
        dpDistinctive[idx] = cellDistinctive;

        // Only evaluate candidates that end on an actual matched word
        if (endedOnMatch) {
          const trailingSpoken = M - i;
          const skippedWords = Math.max(0, cellStart - (currentCursor + 1));
          const totalScore =
            cellScore -
            trailingSpoken * TRAILING_SPOKEN_PENALTY -
            skippedWords * SKIP_WORD_PENALTY;

          // Prefer higher totalScore; break near-ties in favor of staying closer to currentCursor
          if (
            !best ||
            totalScore > best.totalScore + 1e-6 ||
            (Math.abs(totalScore - best.totalScore) <= 1e-6 && scriptIdx < best.endIdx)
          ) {
            best = {
              endIdx: scriptIdx,
              startIdx: cellStart,
              skippedWords,
              matchedCount: cellMatches,
              distinctiveCount: cellDistinctive,
              rawScore: cellScore,
              totalScore,
            };
          }
        }
      }
    }
  }

  if (!best) {
    return empty;
  }

  // If the best explanation for what was spoken is at or behind the current cursor,
  // stay put instead of forcing a match onto similar words further down the script.
  if (best.endIdx <= currentCursor) {
    return {
      nextCursor: currentCursor,
      bestEndIdx: best.endIdx,
      startIdx: best.startIdx,
      skippedWords: best.skippedWords,
      matchedCount: best.matchedCount,
      distinctiveCount: best.distinctiveCount,
      score: best.totalScore,
    };
  }

  const nextCursor = passesSkipGate(best) ? best.endIdx : currentCursor;

  return {
    nextCursor,
    bestEndIdx: best.endIdx,
    startIdx: best.startIdx,
    skippedWords: best.skippedWords,
    matchedCount: best.matchedCount,
    distinctiveCount: best.distinctiveCount,
    score: best.totalScore,
  };
}

/**
 * Sliding-window fuzzy matcher that maps the latest spoken words from a
 * speech transcript onto the script's speakable word array.
 *
 * Returns the updated read cursor index (never moves backward).
 */
export function advanceWordCursor(
  scriptWords: string[],
  currentCursor: number,
  spokenWords: string[],
  options: MatchOptions = {},
): number {
  return analyzeWordMatch(scriptWords, currentCursor, spokenWords, options).nextCursor;
}

export interface TrackerUpdateMeta {
  isFinal?: boolean;
  now?: number;
}

interface PendingJump {
  targetCursor: number;
  skippedWords: number;
  seenCount: number;
  firstSeenAt: number;
}

/**
 * Stateful live voice tracker that wraps `analyzeWordMatch` with:
 * - Hysteresis confirmation for large jumps (skipping 4+ unread words), so a single
 *   flickering interim hypothesis cannot teleport the teleprompter across lines.
 * - Speaking-rate guard to prevent implausibly fast multi-line jumps.
 * - Clean reset when the user manually clicks a word or resets the prompter.
 */
export class VoiceCursorTracker {
  private pendingJump: PendingJump | null = null;
  private lastAdvanceAt = 0;

  reset(): void {
    this.pendingJump = null;
    this.lastAdvanceAt = 0;
  }

  update(
    scriptWords: string[],
    currentCursor: number,
    spokenWords: string[],
    meta: TrackerUpdateMeta = {},
    options: MatchOptions = {},
  ): number {
    const now = meta.now ?? Date.now();
    const isFinal = meta.isFinal ?? false;

    const analysis = analyzeWordMatch(scriptWords, currentCursor, spokenWords, options);

    // No forward movement proposed (either no match, anchored behind cursor, or failed skip gate)
    if (analysis.nextCursor <= currentCursor) {
      // If we anchored solidly near/behind the current cursor, cancel any pending jump
      if (analysis.bestEndIdx >= 0 && analysis.bestEndIdx <= currentCursor + 1) {
        this.pendingJump = null;
      }
      return currentCursor;
    }

    // Normal progression or small skip (0-3 unread words skipped): advance immediately
    if (analysis.skippedWords < 4) {
      this.pendingJump = null;
      this.lastAdvanceAt = now;
      return analysis.nextCursor;
    }

    // Large skip (4+ unread words skipped, e.g. jumping across a line):
    // Require either a finalized strong phrase (4+ matches) OR consistent confirmation
    // across consecutive speech updates.
    const elapsedSinceAdvance =
      this.lastAdvanceAt > 0 ? now - this.lastAdvanceAt : Number.POSITIVE_INFINITY;
    const isStrongFinalJump =
      isFinal && analysis.matchedCount >= 4 && elapsedSinceAdvance >= 350;

    if (isStrongFinalJump) {
      this.pendingJump = null;
      this.lastAdvanceAt = now;
      return analysis.nextCursor;
    }

    if (
      this.pendingJump &&
      now - this.pendingJump.firstSeenAt <= 4000 &&
      analysis.nextCursor >= this.pendingJump.targetCursor &&
      analysis.nextCursor <= this.pendingJump.targetCursor + 6
    ) {
      this.pendingJump.seenCount += 1;
      this.pendingJump.targetCursor = analysis.nextCursor;

      // Confirmed across at least 2 updates (and not an impossibly fast sub-300ms flicker)
      if (
        this.pendingJump.seenCount >= 2 &&
        (isFinal || elapsedSinceAdvance >= 300 || analysis.matchedCount >= 4)
      ) {
        this.pendingJump = null;
        this.lastAdvanceAt = now;
        return analysis.nextCursor;
      }
      return currentCursor;
    }

    // First time seeing this large jump: hold and wait for confirmation on next update
    this.pendingJump = {
      targetCursor: analysis.nextCursor,
      skippedWords: analysis.skippedWords,
      seenCount: 1,
      firstSeenAt: now,
    };
    return currentCursor;
  }
}

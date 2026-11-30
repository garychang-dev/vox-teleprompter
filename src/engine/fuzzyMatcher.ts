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

export interface MatchOptions {
  /** Maximum words ahead of cursor to search (default 14) */
  lookahead?: number;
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
  if (scriptWords.length === 0 || spokenWords.length === 0) {
    return currentCursor;
  }

  const lookahead = options.lookahead ?? 14;
  const maxScriptIdx = scriptWords.length - 1;
  if (currentCursor >= maxScriptIdx) {
    return maxScriptIdx;
  }

  // Only inspect the most recent spoken tail (last 8 words) so long interim strings stay fast
  const tail = spokenWords.slice(-8);
  let cursor = currentCursor;

  // Step through the tail sequentially so we advance smoothly word by word
  for (let t = 0; t < tail.length; t++) {
    const spoken = tail[t];
    const windowStart = cursor + 1;
    const windowEnd = Math.min(maxScriptIdx, cursor + lookahead);

    if (windowStart > maxScriptIdx) break;

    let matchedIdx = -1;

    for (let s = windowStart; s <= windowEnd; s++) {
      const distanceAhead = s - cursor;
      const target = scriptWords[s];

      if (!wordsMatch(spoken, target)) continue;

      // Immediate next 1-2 words: accept any match right away for snappy tracking
      if (distanceAhead <= 2) {
        matchedIdx = s;
        break;
      }

      // Further ahead (3..lookahead): require either a 2-word confirmation
      // or a distinctive longer word (len >= 5) to prevent jumping on "the"/"and"/"to"
      const hasNextConfirmation =
        t + 1 < tail.length &&
        s + 1 <= maxScriptIdx &&
        wordsMatch(tail[t + 1], scriptWords[s + 1]);

      const hasPrevConfirmation =
        t > 0 &&
        s - 1 >= windowStart &&
        wordsMatch(tail[t - 1], scriptWords[s - 1]);

      if (hasNextConfirmation || hasPrevConfirmation) {
        matchedIdx = s;
        break;
      }

      if (distanceAhead <= 6 && target.length >= 5) {
        matchedIdx = s;
        break;
      }
    }

    if (matchedIdx !== -1) {
      cursor = matchedIdx;
    }
  }

  return cursor;
}

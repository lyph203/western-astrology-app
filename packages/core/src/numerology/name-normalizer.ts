const BASE_VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

export function normalizeNameToAscii(rawName: string): string {
  return rawName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/Đ/g, 'D')
    .replace(/đ/g, 'd')
    .toUpperCase()
    .replace(/[^A-Z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isVowelInWord(word: string, idx: number): boolean {
  const ch = word[idx];
  if (!ch) {
    return false;
  }
  if (BASE_VOWELS.has(ch)) {
    return true;
  }
  if (ch === 'Y') {
    for (let i = 0; i < word.length; i += 1) {
      if (BASE_VOWELS.has(word[i]!)) {
        return false;
      }
    }
    return true;
  }
  return false;
}

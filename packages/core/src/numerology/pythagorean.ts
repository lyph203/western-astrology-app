import { PYTHAGOREAN_LETTER_VALUES } from '../data/reference-data.js';
import type { CivilDate, NumerologyProfile } from '../types/index.js';
import { isVowelInWord, normalizeNameToAscii } from './name-normalizer.js';

export function sumDigits(value: number): number {
  let n = Math.abs(Math.trunc(value));
  let total = 0;
  while (n > 0) {
    total += n % 10;
    n = Math.floor(n / 10);
  }
  return total;
}

export function reducePythagorean(value: number, keepMaster: boolean = true): number {
  let n = Math.abs(Math.trunc(value));
  while (n > 9) {
    if (keepMaster && (n === 11 || n === 22 || n === 33)) {
      return n;
    }
    n = sumDigits(n);
  }
  return n;
}

export function computeLifePathNumber(birthDate: CivilDate): number {
  const rYear = reducePythagorean(sumDigits(birthDate.year), true);
  const rMonth = reducePythagorean(birthDate.month, true);
  const rDay = reducePythagorean(birthDate.day, true);
  return reducePythagorean(rYear + rMonth + rDay, true);
}

export function computeUniversalDayNumber(targetDate: CivilDate): number {
  const uYear = reducePythagorean(sumDigits(targetDate.year), true);
  const uMonth = reducePythagorean(targetDate.month, true);
  const uDay = reducePythagorean(targetDate.day, true);
  return reducePythagorean(uYear + uMonth + uDay, true);
}

export function computeNameNumbers(fullName: string | null | undefined): {
  readonly normalizedFullName: string | null;
  readonly expressionNumber: number | null;
  readonly soulUrgeNumber: number | null;
} {
  if (!fullName) {
    return {
      normalizedFullName: null,
      expressionNumber: null,
      soulUrgeNumber: null
    };
  }
  const normalized = normalizeNameToAscii(fullName);
  if (normalized.length === 0) {
    return {
      normalizedFullName: null,
      expressionNumber: null,
      soulUrgeNumber: null
    };
  }

  const words = normalized.split(' ').filter((w) => w.length > 0);
  let expressionWordTotal = 0;
  let soulUrgeWordTotal = 0;
  let hasAnyVowel = false;

  for (const word of words) {
    let wordAllSum = 0;
    let wordVowelSum = 0;
    for (let i = 0; i < word.length; i += 1) {
      const ch = word[i]!;
      const val = PYTHAGOREAN_LETTER_VALUES[ch] ?? 0;
      wordAllSum += val;
      if (isVowelInWord(word, i)) {
        wordVowelSum += val;
        hasAnyVowel = true;
      }
    }
    expressionWordTotal += reducePythagorean(wordAllSum, true);
    if (wordVowelSum > 0) {
      soulUrgeWordTotal += reducePythagorean(wordVowelSum, true);
    }
  }

  return {
    normalizedFullName: normalized,
    expressionNumber: reducePythagorean(expressionWordTotal, true),
    soulUrgeNumber: hasAnyVowel ? reducePythagorean(soulUrgeWordTotal, true) : null
  };
}

export function computeNumerologyProfile(
  birthDate: CivilDate,
  targetDate: CivilDate,
  fullName?: string | null
): NumerologyProfile {
  const rMonth = reducePythagorean(birthDate.month, true);
  const rDay = reducePythagorean(birthDate.day, true);

  const uYear = reducePythagorean(sumDigits(targetDate.year), true);
  const uMonth = reducePythagorean(targetDate.month, true);
  const uDay = reducePythagorean(targetDate.day, true);

  const lifePathNumber = computeLifePathNumber(birthDate);
  const universalDayNumber = computeUniversalDayNumber(targetDate);
  const personalYear = reducePythagorean(rMonth + rDay + uYear, true);
  const personalMonth = reducePythagorean(personalYear + uMonth, true);
  const personalDayNumber = reducePythagorean(personalMonth + uDay, true);

  const nameResult = computeNameNumbers(fullName);

  return {
    lifePathNumber,
    universalDayNumber,
    personalYear,
    personalMonth,
    personalDayNumber,
    normalizedFullName: nameResult.normalizedFullName,
    expressionNumber: nameResult.expressionNumber,
    soulUrgeNumber: nameResult.soulUrgeNumber
  };
}

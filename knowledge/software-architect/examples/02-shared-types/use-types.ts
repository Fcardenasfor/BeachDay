import type { DayResult, HourRow, Result, Verdict } from './types.ts';

// noUncheckedIndexedAccess: rows[0] is HourRow | undefined, so it must be handled.
export function firstWave(rows: readonly HourRow[]): Result<number, 'no-rows' | 'no-marine'> {
  const first = rows[0];
  if (first === undefined) return { ok: false, error: 'no-rows' };
  // exactOptionalPropertyTypes: waveHeightFt is either absent or a number, never an explicit undefined.
  if (first.waveHeightFt === undefined) return { ok: false, error: 'no-marine' };
  return { ok: true, value: first.waveHeightFt };
}

// Exhaustive switch: adding a Verdict without updating this fails to compile.
export function verdictIcon(v: Verdict): string {
  switch (v) {
    case 'Great': return '☀️';
    case 'Good': return '🙂';
    case 'Fair': return '⛅';
    case 'Poor': return '🌧️';
    case 'Unsafe': return '⚠️';
    default: { const never: never = v; return never; }
  }
}

export const sample: DayResult = { date: '2026-12-13', verdict: 'Good', score: 74, reasons: ['Warm', 'Breezy'], bestStart: '13:00' };

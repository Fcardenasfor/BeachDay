// Deliberately wrong: each line must be rejected by the strict options.
import type { HourRow, DayResult } from './types.ts';
export function bad(rows: HourRow[]): number { return rows[0].airTempF; }          // noUncheckedIndexedAccess
export const d: DayResult = { date: 'x', verdict: 'Good', score: 1, reasons: [], bestStart: undefined }; // exactOptionalPropertyTypes

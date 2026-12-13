// Shared types for src/ and netlify/functions/. Types only: no runtime imports.
export type Verdict = 'Great' | 'Good' | 'Fair' | 'Poor' | 'Unsafe';

export type BeachId = string & { readonly __brand: 'BeachId' };

export interface HourRow {
  readonly time: string;            // ISO local time, e.g. "2026-12-13T13:00"
  readonly airTempF: number;
  readonly windMph: number;
  readonly gustMph: number;
  readonly weatherCode: number;     // WMO
  readonly waveHeightFt?: number;   // absent when the marine grid has no value
}

export interface DayResult {
  readonly date: string;            // "YYYY-MM-DD"
  readonly verdict: Verdict;
  readonly score: number;           // 0-100
  readonly reasons: readonly string[];
  readonly bestStart?: string;      // "HH:MM", absent if no good window
}

/** Discriminated union for anything that can fail without throwing. */
export type Result<T, E extends string = string> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

/** Console proposal (server-owned; the client only ever sees it). */
export interface Proposal {
  readonly id: string;
  readonly files: readonly { readonly path: string; readonly sha256: string }[];
  readonly status: 'pending' | 'approved' | 'rejected' | 'committed';
}

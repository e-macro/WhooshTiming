import type { RunningPeriod } from "./qualifying";

export const PRACTICE_MS = 60 * 60 * 1000 
// Regulation based practice time in milliseconds
// We won't consider pre-season tests yet (its time is up to 9 hours per test day)

export function practiceDurationMs(periods: RunningPeriod[], cursorMs: number): number | null {
    if(periods.length === 0) {
        return null
    }
    const practiceStartMs = periods[0].start
    if(cursorMs < practiceStartMs) {
        return PRACTICE_MS
    }
    return Math.max(0, PRACTICE_MS - (cursorMs - practiceStartMs))
}
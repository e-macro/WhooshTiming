import { describe, it, expect } from "vitest"
import { atSec, makeMessage, START } from "./testFactories"
import { buildQualiSegments, buildRunningPeriods, buildSegmentFinishes, isSegmentOver, qualifyingDurationMs, runningTimeMs, type RunningPeriod, type SegmentMilestone } from "./qualifying"

describe('buildQualiSegments', () => {
    it('on all correct segments gives all segment transitions', () => {
        const segments = [
            makeMessage({date: atSec(0), qualifying_phase: null}),
            makeMessage({date: atSec(10), qualifying_phase: 2}),
            makeMessage({date: atSec(20), qualifying_phase: 3}),
        ]
        expect(buildQualiSegments(segments, START)).toEqual([
            {t: 0, segment: 1},
            {t: 10000, segment: 2},
            {t: 20000, segment: 3},
        ])
    })
    it("doesn't spam with several identical segment numbers", () => {
        const segments = [
            makeMessage({date: atSec(0), qualifying_phase: null}),
            makeMessage({date: atSec(10), qualifying_phase: null, message: 'Test message 1'}),
            makeMessage({date: atSec(12), qualifying_phase: null, message: 'Test message 2'}),
            makeMessage({date: atSec(16), qualifying_phase: null, message: 'Test message 3'}),
            makeMessage({date: atSec(20), qualifying_phase: 2}),
            makeMessage({date: atSec(22), qualifying_phase: 2, message: 'Test message 4'}),
            makeMessage({date: atSec(26), qualifying_phase: 2, message: 'Test message 5'}),
            makeMessage({date: atSec(30), qualifying_phase: 3}),
            makeMessage({date: atSec(32), qualifying_phase: 3, message: 'Test message 6'}),
        ]
        expect(buildQualiSegments(segments, START)).toEqual([
            {t: 0, segment: 1},
            {t: 20000, segment: 2},
            {t: 30000, segment: 3},
        ])
    })
    it('returns sorted by date array, no matter how are initial elements located', () => {
        const segments = [
            makeMessage({date: atSec(30), qualifying_phase: 3}),
            makeMessage({date: atSec(32), qualifying_phase: 3, message: 'Test message 6'}),
            makeMessage({date: atSec(0), qualifying_phase: null}),
            makeMessage({date: atSec(10), qualifying_phase: null, message: 'Test message 1'}),
            makeMessage({date: atSec(12), qualifying_phase: null, message: 'Test message 2'}),
            makeMessage({date: atSec(16), qualifying_phase: null, message: 'Test message 3'}),
            makeMessage({date: atSec(20), qualifying_phase: 2}),
            makeMessage({date: atSec(22), qualifying_phase: 2, message: 'Test message 4'}),
            makeMessage({date: atSec(26), qualifying_phase: 2, message: 'Test message 5'})
        ]
        expect(buildQualiSegments(segments, START)).toEqual([
            {t: 0, segment: 1},
            {t: 20000, segment: 2},
            {t: 30000, segment: 3},
        ])
    })
    it('returns single element array of segment: 1 on entry with no certain quali stage in middle of known one', () => {
        expect(buildQualiSegments([], START)).toEqual([{t: 0, segment: 1}])
    })
    it('filters uncertain quali stages in the middle of certain quali stages (Q2 or Q3', () => {
        const segments = [
            makeMessage({date: atSec(0), qualifying_phase: null}),
            makeMessage({date: atSec(10), qualifying_phase: null, message: 'Test message 1'}),
            makeMessage({date: atSec(12), qualifying_phase: null, message: 'Test message 2'}),
            makeMessage({date: atSec(16), qualifying_phase: null, message: 'Test message 3'}),
            makeMessage({date: atSec(20), qualifying_phase: 2}),
            makeMessage({date: atSec(22), qualifying_phase: null, message: 'Test message 4'}),
            makeMessage({date: atSec(26), qualifying_phase: 2, message: 'Test message 5'}),
            makeMessage({date: atSec(30), qualifying_phase: 3}),
            makeMessage({date: atSec(32), qualifying_phase: null, message: 'Test message 6'}),
        ]
        expect(buildQualiSegments(segments, START)).toEqual([
            {t: 0, segment: 1},
            {t: 20000, segment: 2},
            {t: 30000, segment: 3},
        ])
    })
})


describe('buildRunningPeriods', () => {
    const status = (sec: number, message: string) =>
        makeMessage({ category: 'SessionStatus', message, date: atSec(sec) })

    it('turns a red-flagged segment into two periods, as in Melbourne 2026 Q1', () => {
        // 05:00:00 start, 05:10:31 aborted, 05:19:00 restart, 05:26:29 finished
        const messages = [
            status(0, 'SESSION STARTED'),
            status(631, 'SESSION ABORTED'),
            status(1140, 'SESSION STARTED'),
            status(1589, 'SESSION FINISHED'),
        ]
        expect(buildRunningPeriods(messages, START)).toEqual([
            { start: 0, end: 631_000 },
            { start: 1_140_000, end: 1_589_000 },
        ])
    })

    it('ignores everything that is not a session status message', () => {
        // A red flag and a TRACK CLEAR during the stoppage must not move the clock —
        // TRACK CLEAR in particular arrives minutes before the real restart.
        const messages = [
            status(0, 'SESSION STARTED'),
            makeMessage({ category: 'Flag', flag: 'RED', scope: 'Track', message: 'RED FLAG', date: atSec(100) }),
            makeMessage({ category: 'Flag', flag: 'CLEAR', scope: 'Track', message: 'TRACK CLEAR', date: atSec(200) }),
            status(300, 'SESSION FINISHED'),
        ]
        expect(buildRunningPeriods(messages, START)).toEqual([
            { start: 0, end: 300_000 },
        ])
    })

    it('ignores a stop that has no preceding start', () => {
        const messages = [
            status(50, 'SESSION ABORTED'),
            status(100, 'SESSION STARTED'),
            status(200, 'SESSION FINISHED'),
        ]
        expect(buildRunningPeriods(messages, START)).toEqual([
            { start: 100_000, end: 200_000 },
        ])
    })

    it('keeps the first start when two arrive in a row', () => {
        // Overwriting with the second would silently drop the time in between.
        const messages = [
            status(0, 'SESSION STARTED'),
            status(60, 'SESSION STARTED'),
            status(200, 'SESSION FINISHED'),
        ]
        expect(buildRunningPeriods(messages, START)).toEqual([
            { start: 0, end: 200_000 },
        ])
    })

    it('leaves a period open (end: null) when the data ends with the clock running', () => {
        const messages = [
            status(0, 'SESSION STARTED'),
            status(100, 'SESSION FINISHED'),
            status(200, 'SESSION STARTED'),
        ]
        expect(buildRunningPeriods(messages, START)).toEqual([
            { start: 0, end: 100_000 },
            { start: 200_000, end: null },
        ])
    })

    it('orders by time, not by the order messages arrive in', () => {
        const messages = [
            status(1589, 'SESSION FINISHED'),
            status(1140, 'SESSION STARTED'),
            status(631, 'SESSION ABORTED'),
            status(0, 'SESSION STARTED'),
        ]
        expect(buildRunningPeriods(messages, START)).toEqual([
            { start: 0, end: 631_000 },
            { start: 1_140_000, end: 1_589_000 },
        ])
    })

    it('returns no periods when there are no status messages', () => {
        expect(buildRunningPeriods([], START)).toEqual([])
    })
})

// Real timestamps, ms since session start. Comments carry the wall-clock time from race_control.

// Singapore 2026 Sprint Qualifying (11379), start 12:30:00.
// SQ1 has a red flag, and SESSION STARTED lags the green light by 2.2 s, so its running
// time sums to 11:58.291 — 1.709 s short of the regulation 12:00.
const SINGAPORE_PERIODS: RunningPeriod[] = [
    { start: 2_209, end: 351_495 },          // 12:30:02.209 – 12:35:51.495 (aborted)
    { start: 960_110, end: 1_329_115 },      // 12:46:00.110 – 12:52:09.115 (finished)
    { start: 2_460_106, end: 3_060_098 },    // SQ2 13:11:00.106 – 13:21:00.098
    { start: 3_480_118, end: 3_960_133 },    // SQ3 13:28:00.118 – 13:36:00.133
]
const SINGAPORE_FINISHES = [{ t: 1_329_115 }, { t: 3_060_098 }, { t: 3_960_133 }]
const SQ1: SegmentMilestone = { t: 0, segment: 1 }
const SQ2: SegmentMilestone = { t: 2_460_000, segment: 2 }

// Mexico City 2024 Qualifying (9621), start 21:00:00.
// Q2 ends under a red flag: SESSION FINISHED arrives while the clock is already stopped,
// so it closes no period — and there is no chequered flag at all.
const MEXICO_PERIODS: RunningPeriod[] = [
    { start: 321, end: 1_080_275 },          // Q1 21:00:00.321 – 21:18:00.275
    { start: 1_500_330, end: 2_390_443 },    // Q2 21:25:00.330 – 21:39:50.443 (aborted)
    { start: 3_180_356, end: 3_900_301 },    // Q3 21:53:00.356 – 22:05:00.301
]
const MEXICO_FINISHES = [{ t: 1_080_275 }, { t: 2_549_617 }, { t: 3_900_301 }] // Q2 at 21:42:29.617
const MEXICO_Q2: SegmentMilestone = { t: 1_500_000, segment: 2 }
const MEXICO_Q3: SegmentMilestone = { t: 3_180_000, segment: 3 }

// Melbourne 2026 Qualifying (11230), start 05:00:00. Q3 running time sums to 13:00.7 —
// a minute over the regulation 12:00, so the countdown reaches zero before FINISHED.
const MELBOURNE_Q3_PERIODS: RunningPeriod[] = [
    { start: 3_540_193, end: 3_733_924 },    // 05:59:00.193 – 06:02:13.924 (aborted)
    { start: 4_200_218, end: 4_787_194 },    // 06:10:00.218 – 06:19:47.194 (finished)
]
const MELBOURNE_Q3: SegmentMilestone = { t: 3_540_000, segment: 3 }

describe('buildSegmentFinishes', () => {
    const status = (sec: number, message: string) =>
        makeMessage({ category: 'SessionStatus', message, date: atSec(sec) })

    it('keeps only SESSION FINISHED — not ABORTED, STARTED or the chequered flag', () => {
        const messages = [
            status(0, 'SESSION STARTED'),
            status(100, 'SESSION ABORTED'),
            status(200, 'SESSION STARTED'),
            makeMessage({ category: 'Flag', flag: 'CHEQUERED', scope: 'Track', message: 'CHEQUERED FLAG', date: atSec(300) }),
            status(300, 'SESSION FINISHED'),
        ]
        expect(buildSegmentFinishes(messages, START)).toEqual([{ t: 300_000 }])
    })

    it('keeps a FINISHED that arrives while the clock is stopped, as in Mexico City 2024 Q2', () => {
        const messages = [
            status(0, 'SESSION STARTED'),
            status(100, 'SESSION ABORTED'),
            status(259, 'SESSION FINISHED'),
        ]
        expect(buildSegmentFinishes(messages, START)).toEqual([{ t: 259_000 }])
    })

    it('orders by time, not by the order messages arrive in', () => {
        const messages = [
            status(900, 'SESSION FINISHED'),
            status(300, 'SESSION FINISHED'),
            status(600, 'SESSION FINISHED'),
        ]
        expect(buildSegmentFinishes(messages, START)).toEqual([{ t: 300_000 }, { t: 600_000 }, { t: 900_000 }])
    })

    it('returns no finishes when there are none', () => {
        expect(buildSegmentFinishes([], START)).toEqual([])
    })
})

describe('runningTimeMs', () => {
    it('sums every running period of the segment', () => {
        // 5:49.286 + 6:09.005
        expect(runningTimeMs(SINGAPORE_PERIODS, SQ1.t, 1_329_115)).toBe(718_291)
    })

    it('counts the open part of a period only up to the cursor', () => {
        // 12:33:00 — three minutes in, minus the 2.2 s before SESSION STARTED
        expect(runningTimeMs(SINGAPORE_PERIODS, SQ1.t, 180_000)).toBe(177_791)
    })

    it('stands still while the clock is stopped', () => {
        // 12:38:00 and 12:45:00 are both inside the red flag
        expect(runningTimeMs(SINGAPORE_PERIODS, SQ1.t, 480_000)).toBe(349_286)
        expect(runningTimeMs(SINGAPORE_PERIODS, SQ1.t, 900_000)).toBe(349_286)
    })

    it('ignores periods of earlier segments', () => {
        // 13:12:00 — one minute into SQ2; SQ1's 11:58 must not leak in
        expect(runningTimeMs(SINGAPORE_PERIODS, SQ2.t, 2_520_000)).toBe(59_894)
    })

    it('runs a period with no end (end: null) up to the cursor', () => {
        const periods: RunningPeriod[] = [{ start: 1_000, end: null }]
        expect(runningTimeMs(periods, 0, 61_000)).toBe(60_000)
    })

    it('is zero before the clock first starts', () => {
        expect(runningTimeMs(SINGAPORE_PERIODS, SQ1.t, 1_000)).toBe(0)
        expect(runningTimeMs([], 0, 1_000_000)).toBe(0)
    })
})

describe('isSegmentOver', () => {
    it('is false when nothing has finished yet', () => {
        expect(isSegmentOver(SINGAPORE_FINISHES, SQ1.t, 600_000)).toBe(false)
        expect(isSegmentOver([], 0, 600_000)).toBe(false)
    })

    it('is true from the FINISHED of the current segment onwards', () => {
        expect(isSegmentOver(SINGAPORE_FINISHES, SQ1.t, 1_329_115)).toBe(true)
        // 13:00:00, between SQ1 and SQ2 — the label still says SQ1
        expect(isSegmentOver(SINGAPORE_FINISHES, SQ1.t, 1_800_000)).toBe(true)
    })

    it("ignores the previous segment's FINISHED", () => {
        // 21:53:30, Mexico Q3 — the latest FINISHED is Q2's at 21:42:29
        expect(isSegmentOver(MEXICO_FINISHES, MEXICO_Q3.t, 3_210_000)).toBe(false)
    })

    it('treats a red flag as a pause, and only the later FINISHED as the end', () => {
        // Mexico Q2: 21:41:00 stopped but not over; 21:43:00 over
        expect(isSegmentOver(MEXICO_FINISHES, MEXICO_Q2.t, 2_460_000)).toBe(false)
        expect(isSegmentOver(MEXICO_FINISHES, MEXICO_Q2.t, 2_580_000)).toBe(true)
    })
})

describe('qualifyingDurationMs', () => {
    it('shows 0 after the segment finished, even if running time fell short (Singapore SQ1 0:01)', () => {
        expect(qualifyingDurationMs(SINGAPORE_PERIODS, 'Sprint Qualifying', SQ1, SINGAPORE_FINISHES, 1_329_115)).toBe(0)
        expect(qualifyingDurationMs(SINGAPORE_PERIODS, 'Sprint Qualifying', SQ1, SINGAPORE_FINISHES, 1_800_000)).toBe(0)
    })

    it('counts down the remaining time just before the finish', () => {
        // 12:52:09.000 — 115 ms before FINISHED: 12:00 − 11:58.176
        expect(qualifyingDurationMs(SINGAPORE_PERIODS, 'Sprint Qualifying', SQ1, SINGAPORE_FINISHES, 1_329_000)).toBe(1_824)
    })

    it('freezes under a red flag and drops to 0 only on FINISHED (Mexico City 2024 Q2)', () => {
        // 15:00 − 14:50.113 left when the red flag came out
        expect(qualifyingDurationMs(MEXICO_PERIODS, 'Qualifying', MEXICO_Q2, MEXICO_FINISHES, 2_400_000)).toBe(9_887)
        expect(qualifyingDurationMs(MEXICO_PERIODS, 'Qualifying', MEXICO_Q2, MEXICO_FINISHES, 2_549_000)).toBe(9_887)
        expect(qualifyingDurationMs(MEXICO_PERIODS, 'Qualifying', MEXICO_Q2, MEXICO_FINISHES, 2_549_617)).toBe(0)
    })

    it("starts the next segment from its full length despite the previous FINISHED", () => {
        // 21:53:30, Mexico Q3: 12:00 − 0:29.644
        expect(qualifyingDurationMs(MEXICO_PERIODS, 'Qualifying', MEXICO_Q3, MEXICO_FINISHES, 3_210_000)).toBe(690_356)
    })

    it('uses the regulation length of the session type and segment', () => {
        const segmentAt = (segment: 1 | 2 | 3) => ({ t: 0, segment })
        const full = (sessionName: string, segment: 1 | 2 | 3) =>
            qualifyingDurationMs([], sessionName, segmentAt(segment), [], 0)
        expect([full('Qualifying', 1), full('Qualifying', 2), full('Qualifying', 3)])
            .toEqual([18 * 60_000, 15 * 60_000, 12 * 60_000])
        expect([full('Sprint Qualifying', 1), full('Sprint Qualifying', 2), full('Sprint Qualifying', 3)])
            .toEqual([12 * 60_000, 10 * 60_000, 8 * 60_000])
    })

    it('never goes negative when the clock overruns the regulation length (Melbourne 2026 Q3)', () => {
        // 06:19:47.000 — 13:00.5 run, FINISHED still 194 ms away
        expect(qualifyingDurationMs(MELBOURNE_Q3_PERIODS, 'Qualifying', MELBOURNE_Q3, [], 4_787_000)).toBe(0)
    })
})

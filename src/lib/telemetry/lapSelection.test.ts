import { describe, expect, it } from "vitest"
import { makeLap } from "../replay/testFactories"
import type { SegmentMilestone } from "../replay/qualifying"
import type { CompletedLap } from "../replay/timeIndex"
import type { Lap } from "../types/openf1"
import { defaultModeChoice, fastestLapNumber, pickSegmentLaps, selectLaps, type ModeChoice } from "./lapSelection"

const lap = (driver_number: number, lap_number: number, lap_duration: number | null, overrides: Partial<Lap> = {}) =>
    makeLap({ driver_number, lap_number, lap_duration, date_start: '2025-10-19T19:00:00+00:00', ...overrides })

// Two drivers whose best laps fall on different lap numbers — the case "LAP N for everyone" cannot show.
// VER's lap 1 is the quickest number in the data, but it has no start time (standing start),
// so it is not a completed lap and must never be picked. His lap 4 is a pit lap with no time.
const LAPS = [
    lap(4, 4, 96.5),
    lap(1, 3, 96.8),
    lap(1, 1, 90.0, { date_start: null }),
    lap(4, 2, 97.9),
    lap(1, 4, null),
    lap(4, 3, 97.2),
    lap(1, 2, 97.5),
]

const picked = (m: Map<number, CompletedLap>) =>
    Object.fromEntries([...m].map(([driver, l]) => [driver, l.lap_number]))

describe('selectLaps', () => {
    it('lapNumber: the same lap number for every driver who completed it', () => {
        expect(picked(selectLaps(LAPS, { mode: 'lapNumber', number: 3 }))).toEqual({ 1: 3, 4: 3 })
    })

    it('lapNumber: leaves out a driver whose lap has no time, so his chip can be disabled', () => {
        expect(picked(selectLaps(LAPS, { mode: 'lapNumber', number: 4 }))).toEqual({ 4: 4 })
    })

    it('lapNumber: is empty for a lap nobody drove', () => {
        expect(selectLaps(LAPS, { mode: 'lapNumber', number: 99 }).size).toBe(0)
    })

    it('fastest: each driver gets his own best lap, whatever its number', () => {
        expect(picked(selectLaps(LAPS, { mode: 'fastest' }))).toEqual({ 1: 3, 4: 4 })
    })

    it('fastest: ignores a quicker-looking lap that never completed', () => {
        expect(selectLaps(LAPS, { mode: 'fastest' }).get(1)?.lap_duration).toBe(96.8)
    })

    it('fastest: is empty when there are no laps', () => {
        expect(selectLaps([], { mode: 'fastest' }).size).toBe(0)
    })

    it('throws on a mode it does not know instead of returning nothing', () => {
        // Only reachable if bad state sneaks past the types — the never check covers compile time
        expect(() => selectLaps(LAPS, { mode: 'segment' } as unknown as ModeChoice)).toThrow('segment')
    })
})

describe('fastestLapNumber', () => {
    it('returns the number of the driver\'s fastest completed lap', () => {
        expect(fastestLapNumber(LAPS, 1)).toBe(3)
        expect(fastestLapNumber(LAPS, 4)).toBe(4)
    })

    it('is null for a driver with no completed laps', () => {
        expect(fastestLapNumber(LAPS, 99)).toBeNull()
        expect(fastestLapNumber([lap(7, 1, null)], 7)).toBeNull()
    })
})

describe('defaultModeChoice', () => {
    it('opens practice and qualifying on each driver\'s fastest lap', () => {
        expect(defaultModeChoice('Qualifying', LAPS, 1)).toEqual({ mode: 'fastest' })
        expect(defaultModeChoice('Practice', LAPS, 1)).toEqual({ mode: 'fastest' })
    })

    it('opens a race on the first driver\'s fastest lap number, shared by everyone', () => {
        expect(defaultModeChoice('Race', LAPS, 1)).toEqual({ mode: 'lapNumber', number: 3 })
        expect(defaultModeChoice('Race', LAPS, 4)).toEqual({ mode: 'lapNumber', number: 4 })
    })

    it('falls back to fastest in a race when no lap number can be found', () => {
        expect(defaultModeChoice('Race', LAPS, undefined)).toEqual({ mode: 'fastest' })
        expect(defaultModeChoice('Race', [], 1)).toEqual({ mode: 'fastest' })
        expect(defaultModeChoice('Race', [lap(7, 1, null)], 7)).toEqual({ mode: 'fastest' })
    })
})

describe('pickSegmentLaps', () => {
    // Austin 2025 qualifying (9884): starts 21:00Z; Q2 begins 36 min in, Q3 at 59 min —
    // the boundaries buildQualiSegments produces, relative to the session start.
    const START_MS = Date.parse('2025-10-18T21:00:00Z')
    const MIN = 60_000
    const AUSTIN_Q: SegmentMilestone[] = [
        { t: 0, segment: 1 },
        { t: 36 * MIN, segment: 2 },
        { t: 59 * MIN, segment: 3 },
    ]
    const at = (minutes: number) => new Date(START_MS + minutes * MIN).toISOString()
    const qLap = (lap_number: number, minutes: number, overrides: Partial<Lap> = {}) =>
        lap(1, lap_number, 94, { date_start: at(minutes), ...overrides })

    const numbers = (laps: CompletedLap[]) => laps.map(l => l.lap_number)

    it('places laps by their absolute start, measured from the session start', () => {
        // Comparing the absolute ISO time with the relative boundaries would put every lap "after Q3"
        const laps = [qLap(2, 5), qLap(9, 40), qLap(15, 62)]
        expect(numbers(pickSegmentLaps(laps, AUSTIN_Q, START_MS, 1))).toEqual([2])
        expect(numbers(pickSegmentLaps(laps, AUSTIN_Q, START_MS, 2))).toEqual([9])
        expect(numbers(pickSegmentLaps(laps, AUSTIN_Q, START_MS, 3))).toEqual([15])
    })

    it('keeps a lap in the segment where it started, even if it ends after the boundary', () => {
        // Starts 30 s before Q2 opens — still a Q1 lap
        const lastQ1 = qLap(7, 35.5)
        expect(numbers(pickSegmentLaps([lastQ1], AUSTIN_Q, START_MS, 1))).toEqual([7])
        expect(pickSegmentLaps([lastQ1], AUSTIN_Q, START_MS, 2)).toEqual([])
    })

    it('puts a lap starting exactly on a boundary into the new segment', () => {
        expect(numbers(pickSegmentLaps([qLap(10, 36)], AUSTIN_Q, START_MS, 2))).toEqual([10])
    })

    it('drops laps that started before the session', () => {
        expect(pickSegmentLaps([qLap(1, -2)], AUSTIN_Q, START_MS, 1)).toEqual([])
    })

    it('drops laps with no time or no start', () => {
        const laps = [qLap(3, 10, { lap_duration: null }), qLap(4, 10, { date_start: null })]
        expect(pickSegmentLaps(laps, AUSTIN_Q, START_MS, 1)).toEqual([])
    })

    it('is empty for a segment nobody reached', () => {
        // Session stopped before Q3: only two boundaries exist
        expect(pickSegmentLaps([qLap(9, 40)], AUSTIN_Q.slice(0, 2), START_MS, 3)).toEqual([])
    })

    it('does not change the boundaries it searches', () => {
        // Shared with every render and the segment toggle — a stray assignment would corrupt them
        const milestones = AUSTIN_Q.map(m => ({ ...m }))
        pickSegmentLaps([qLap(2, 5), qLap(9, 40), qLap(15, 62)], milestones, START_MS, 3)
        expect(milestones).toEqual(AUSTIN_Q)
    })
})

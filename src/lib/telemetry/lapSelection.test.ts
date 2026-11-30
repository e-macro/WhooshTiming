import { describe, expect, it } from "vitest"
import { makeLap } from "../replay/testFactories"
import type { CompletedLap } from "../replay/timeIndex"
import type { Lap } from "../types/openf1"
import { defaultModeChoice, fastestLapNumber, selectLaps, type ModeChoice } from "./lapSelection"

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

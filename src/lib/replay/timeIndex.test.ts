import { describe, it, expect } from "vitest";
import { annotatePb, buildBestTimeline, buildLapMilestones, buildSectorIndex, buildSessionBest, buildTimeIndex, driverStatus, isDriverOut, searchLatest, type LapMilestone, type LapPoint } from "./timeIndex";
import { atSec, makeCompletedLap, makeLap, makePosition, START } from "./testFactories";

const makeLapPoint = (overrides: Partial<LapPoint> = {}): LapPoint => ({
    t: 0,
    duration: 100,
    lapNumber: 1,
    isPb: false,
    isPitOutLap: false,
    ...overrides
})

describe('searchLatest', () => {
    it('returns the last point with t <= cursor', () => {
        const points = [{ t: 10 }, { t: 30 }, { t: 50 }];
        const result = searchLatest(points, 35);
        expect(result).toEqual({ t: 30})
    })
    it('returns the point where cursor equals its t exactly', () => {
        const points = [{ t: 10 }, { t: 30 }, { t: 50 }];
        const result = searchLatest(points, 30);
        expect(result).toEqual({ t: 30})
    })
    it('returns null before first point', () => {
        const points = [{ t: 10 }, { t: 30 }, { t: 50 }];
        const result = searchLatest(points, 5);
        expect(result).toEqual(null)
    })
    it('returns last point after reaching it', () => {
        const points = [{ t: 10 }, { t: 30 }, { t: 50 }];
        const result = searchLatest(points, 60);
        expect(result).toEqual({ t: 50 })
    })
    it('returns null for empty array', () => {
        const result = searchLatest([], 0);
        expect(result).toEqual(null)
    })
})

describe('buildTimeIndex', () => {
    it('groups records by driver number', () => {
        const records = [
            makePosition({ driver_number: 1}),
            makePosition({ driver_number: 44}),
            makePosition({ driver_number: 1})
        ]
        const index = buildTimeIndex(records, 0, r => ({ position: r.position}), r => new Date(r.date).getTime())
        expect(index.get(1)).toHaveLength(2)
        expect(index.get(44)).toHaveLength(1);
    })
})

describe('annotatePb', () => {
    it('identifies personal best laps', () => {
        const laps = [
            makeLapPoint({ duration: 100 }),
            makeLapPoint({ duration: 110 }),
            makeLapPoint({ duration: 90 })
        ]
        const index = new Map([[1, laps]])
        annotatePb(index)
        expect(index.get(1)![0].isPb).toBe(true)
        expect(index.get(1)![1].isPb).toBe(false)
        expect(index.get(1)![2].isPb).toBe(true)
    })
    it('tracks personal bests independently per driver', () => {
        const index = new Map([
            [1, [makeLapPoint({ duration: 90})]],
            [44, [makeLapPoint({ duration: 100})]]
        ])
        annotatePb(index)
        expect(index.get(1)![0].isPb).toBe(true)
        expect(index.get(44)![0].isPb).toBe(true)
    })
    it('FOR QUALI: Separates Q1 times from other quali segments', () => {
        const index = new Map([
            [1, [makeLapPoint({ t: 0, duration: 90}), makeLapPoint({ t: 10000, duration: 100})]],
        ])
        annotatePb(index, [0, 5000, 10000])
        expect(index.get(1)![0].isPb).toBe(true)
        expect(index.get(1)![1].isPb).toBe(true)
    })
})

const START_2025 = Date.parse('2025-01-01T00:00:00+00:00')

describe('buildSessionBest', () => {
    it('identifies fastest lap throughout the race at a certain time point', () => {
        const laps = [
            makeCompletedLap({ lap_duration: 90}),
            makeCompletedLap({ lap_duration: 85, date_start: '2025-01-01T01:00:00+00:00'}),
            makeCompletedLap({ lap_duration: 100, date_start: '2025-01-01T02:00:00+00:00'})
        ]
        const best = buildSessionBest(laps, START_2025)
        expect(best).toEqual([
            { t: 90000, best: 90, driverNumber: 1, lapNumber: 1},
            { t: 3685000, best: 85, driverNumber: 1, lapNumber: 1}
        ])
    })
})

describe('buildLapMilestones', () => {
    it('creates a milestone for each new max', () => {
        const laps = [
            makeCompletedLap({ lap_number: 1}),
            makeCompletedLap({ lap_number: 2, date_start: '2025-01-01T00:01:30+00:00'}),
            makeCompletedLap({ lap_number: 3, date_start: '2025-01-01T00:03:00+00:00'})
        ]
        const milestones = buildLapMilestones(laps, START_2025)
        expect(milestones).toEqual([
            { t: 90000, lapNumber: 1},
            { t: 180000, lapNumber: 2},
            { t: 270000, lapNumber: 3}
        ])
    })
    it('ignores laps thar don`t beat the current max', () => {
        const mixedLaps = [
            makeCompletedLap({ lap_number: 1, driver_number: 1 }),
            makeCompletedLap({ lap_number: 2, driver_number: 1, date_start: '2025-01-01T00:01:30+00:00' }),
            makeCompletedLap({ lap_number: 1, driver_number: 4, date_start: '2025-01-01T00:03:00+00:00' })
        ]
        const mixedMilestones = buildLapMilestones(mixedLaps, START_2025)
        expect(mixedMilestones).toHaveLength(2)
        expect(mixedMilestones.map(m => m.lapNumber)).toEqual([1, 2])
    })
    it('tracks lap_number, not lap_duration (regression)', () => {
        const regressedLaps = [
            makeCompletedLap({ lap_number: 1, lap_duration: 500 }),
            makeCompletedLap({ lap_number: 2, lap_duration: 999, date_start: '2025-01-01T00:18:00+00:00'})
        ]
        const regressedMilestones = buildLapMilestones(regressedLaps, START_2025)
        expect(regressedMilestones.map(m => m.lapNumber)).toEqual([1, 2])
    })
    it('returns empty array for empty input', () => {
    expect(buildLapMilestones([], 0)).toEqual([])
    })
})

describe('isDriverOut', () => {
    const milestones: LapMilestone[] = Array.from({length: 9}, (_, i) => ({
        t: (i+1)*1000,
        lapNumber: i + 1
    }))
    const makeIndex = (points: LapPoint[]) => new Map<number, LapPoint[]>([[1, points]])
    it('driver keeping pace is not out', () => {
        const idx = makeIndex([
            makeLapPoint({t: 8000}),
            makeLapPoint({t: 9000})
        ])
        expect(isDriverOut(idx, milestones, 1, 9500, 3)).toBe(false)
    })
    it('lapped-but-running driver is not out regardless of lap number', () => {
        const idx = makeIndex([
            makeLapPoint({t: 9000, lapNumber: 2})
        ])
        expect(isDriverOut(idx, milestones, 1, 9500, 3)).toBe(false)
    })
    it('stopped driver is out', () => {
        const idx = makeIndex([makeLapPoint({t: 2000})])
        expect(isDriverOut(idx, milestones, 1, 9500, 3)).toBe(true)
    })
    it('driver with no laps is not out before the leader gets going', () => {
        expect(isDriverOut(makeIndex([]), milestones, 1, 500, 3)).toBe(false)
    })
})

describe('driverStatus', () => {
    // LapPoint mixes units: `t` is ms from session start, `duration` is seconds.
    // Session best of 80 s puts the "not a real attempt" limit at 80 * 1.4 = 112 s.
    const BEST = 80

    // A lap completing at `endMs` that took `duration` seconds started
    // `duration * 1000` earlier — that is what driverStatus reconstructs.
    const lapEndingAt = (endMs: number, duration: number, overrides: Partial<LapPoint> = {}) =>
        makeLapPoint({ t: endMs, duration, ...overrides })

    it('reports IN PIT when the driver has no laps at all', () => {
        expect(driverStatus([], 5_000, BEST)).toBe('IN PIT')
    })

    it('reports IN PIT once every lap of the driver is already complete', () => {
        const laps = [lapEndingAt(100_000, 100)]
        expect(driverStatus(laps, 150_000, BEST)).toBe('IN PIT')
    })

    it('reports ON LAP while the cursor sits inside a normal lap', () => {
        const laps = [lapEndingAt(100_000, 100), lapEndingAt(190_000, 90)]
        expect(driverStatus(laps, 150_000, BEST)).toBe('ON LAP')
    })

    it('reports ON LAP on the very first lap, before anything has completed', () => {
        // searchLatestIndex returns -1 here, so the current lap is index 0.
        const laps = [lapEndingAt(100_000, 100)]
        expect(driverStatus(laps, 50_000, BEST)).toBe('ON LAP')
    })

    it('reports IN PIT between laps — the next lap has not started yet', () => {
        const laps = [lapEndingAt(100_000, 100), lapEndingAt(400_000, 90)] // starts at 310_000
        expect(driverStatus(laps, 200_000, BEST)).toBe('IN PIT')
    })

    it('reports OUT LAP for a pit-out lap even though it exceeds the slow-lap limit', () => {
        // 120 s > 112 s limit: proves the pit-out check runs before the limit check,
        // which is why the limit never has to accommodate warm-up laps.
        const laps = [lapEndingAt(100_000, 100), lapEndingAt(220_000, 120, { isPitOutLap: true })]
        expect(driverStatus(laps, 150_000, BEST)).toBe('OUT LAP')
    })

    it('reports IN PIT for a garage stint disguised as a lap', () => {
        // Melbourne 2026 FP1 really contains a 1497 s "lap"; is_pit_out_lap is false there.
        const laps = [lapEndingAt(100_000, 100), lapEndingAt(700_000, 600)] // starts at 100_000
        expect(driverStatus(laps, 300_000, BEST)).toBe('IN PIT')
    })

    it('reports ON LAP for absence of record time', () => {
        const laps = [lapEndingAt(100_000, 100), lapEndingAt(700_000, 600)] // starts at 100_000
        expect(driverStatus(laps, 80_000, null)).toBe('ON LAP')
    })
})

describe('buildSectorIndex', () => {
    it('Full lap with all 3 sector times appear in all 3 indexes', () => {
        const laps = [
            makeLap({date_start: atSec(0), duration_sector_1: 10, duration_sector_2: 20, duration_sector_3: 30, lap_duration: 60}),
            makeLap({date_start: atSec(10), duration_sector_1: 20, duration_sector_2: 30, duration_sector_3: 30, lap_duration: 80}),
            makeLap({date_start: atSec(0), duration_sector_1: 30, duration_sector_2: 30, duration_sector_3: 30, lap_duration: 90})
        ]
        expect(buildSectorIndex(laps, START, 1).get(1)?.map(idx => idx.duration)).toEqual([10, 20, 30])
        expect(buildSectorIndex(laps, START, 2).get(1)?.map(idx => idx.duration)).toEqual([20, 30, 30])
        expect(buildSectorIndex(laps, START, 3).get(1)?.map(idx => idx.duration)).toEqual([30, 30, 30])
    })
    it('laps with S3 = null won`t be ignored but in S3 index', () => {
        const laps = [
            makeLap({date_start: atSec(0), duration_sector_1: 10, duration_sector_2: 20, duration_sector_3: null, lap_duration: 60}),
            makeLap({date_start: atSec(10), duration_sector_1: 20, duration_sector_2: 30, duration_sector_3: 30, lap_duration: 80}),
            makeLap({date_start: atSec(0), duration_sector_1: 30, duration_sector_2: 30, duration_sector_3: null, lap_duration: 90})
        ]
        expect(buildSectorIndex(laps, START, 2).get(1)?.map(idx => idx.t)).toEqual([30000, 60000, 60000])
        expect(buildSectorIndex(laps, START, 3).get(1)?.map(idx => idx.duration)).toEqual([30])
    })
    it('Index is still built even if lap_duration is unknown but sector times are known', () => {
        const laps = [
            makeLap({date_start: atSec(0), duration_sector_1: 10, duration_sector_2: 20, duration_sector_3: 30, lap_duration: null}),
            makeLap({date_start: atSec(10), duration_sector_1: 20, duration_sector_2: 30, duration_sector_3: 30, lap_duration: null}),
            makeLap({date_start: atSec(0), duration_sector_1: 30, duration_sector_2: 30, duration_sector_3: 20, lap_duration: null})
        ]
        expect(buildSectorIndex(laps, START, 1).get(1)?.map(idx => idx.duration)).toEqual([10, 20, 30])

    })
    it('Index is not building with date_start: null', () => {
        const laps = [
            makeLap({date_start: null, duration_sector_1: 10, duration_sector_2: 20, duration_sector_3: 30, lap_duration: null}),
            makeLap({date_start: atSec(10), duration_sector_1: 20, duration_sector_2: 30, duration_sector_3: 30, lap_duration: null}),
            makeLap({date_start: null, duration_sector_1: 30, duration_sector_2: 30, duration_sector_3: 20, lap_duration: null})
        ]
        expect(buildSectorIndex(laps, START, 1).get(1)?.map(idx => idx.duration)).toEqual([20])
    })
})



describe('buildBestTimeline', () => {
    // A point as the sector indexes produce them; isPb is per-driver and irrelevant here,
    // because this timeline is the record across ALL drivers.
    const point = (t: number, duration: number, lapNumber = 1) => ({ t, duration, isPb: false, lapNumber })

    it('records a new entry only when the session record improves', () => {
        const index = new Map([
            [1, [point(1_000, 30)]],
            [16, [point(2_000, 28)]],
        ])
        expect(buildBestTimeline(index)).toEqual([
            { t: 1_000, best: 30, driverNumber: 1 },
            { t: 2_000, best: 28, driverNumber: 16 },
        ])
    })

    it('ignores a time that does not beat the standing record', () => {
        const index = new Map([
            [1, [point(1_000, 28)]],
            [16, [point(2_000, 29)]],   // slower, arrives later
        ])
        expect(buildBestTimeline(index)).toEqual([
            { t: 1_000, best: 28, driverNumber: 1 },
        ])
    })

    it('leaves the record with whoever set it first when two times are equal', () => {
        // Strict `<`: matching the record is not beating it, which is also how the
        // timing table breaks ties.
        const index = new Map([
            [1, [point(1_000, 28)]],
            [16, [point(2_000, 28)]],
        ])
        expect(buildBestTimeline(index)).toEqual([
            { t: 1_000, best: 28, driverNumber: 1 },
        ])
    })

    it('orders by time, not by the order drivers appear in the map', () => {
        // Driver 16 is first in the map but set his time later. Without the sort the
        // running minimum would start from 27 and swallow the earlier 30.
        const index = new Map([
            [16, [point(2_000, 27)]],
            [1, [point(1_000, 30)]],
        ])
        expect(buildBestTimeline(index)).toEqual([
            { t: 1_000, best: 30, driverNumber: 1 },
            { t: 2_000, best: 27, driverNumber: 16 },
        ])
    })

    it('walks every point of every driver, not just the first', () => {
        const index = new Map([
            [1, [point(1_000, 30), point(3_000, 26)]],
            [16, [point(2_000, 28), point(4_000, 29)]],
        ])
        expect(buildBestTimeline(index)).toEqual([
            { t: 1_000, best: 30, driverNumber: 1 },
            { t: 2_000, best: 28, driverNumber: 16 },
            { t: 3_000, best: 26, driverNumber: 1 },
        ])
    })

    it('returns an empty timeline for an empty index', () => {
        expect(buildBestTimeline(new Map())).toEqual([])
    })
})

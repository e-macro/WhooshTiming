import type { Lap } from "../types/openf1";

export type TimePoint<T = unknown> = T & {t: number}
export type LapPoint = TimePoint<{ duration: number; lapNumber: number; isPb: boolean, isPitOutLap: boolean}> // duration in seconds, t in miliseconds
export type CompletedLap = Lap & { lap_duration: number, date_start: string }
export type LapMilestone = { t: number, lapNumber: number}
export type BestPoint = {t: number, best: number, driverNumber: number}
export type SectorData = { index: Map<number, SectorPoint[]>, best: BestPoint[] }

export function buildTimeIndex<R extends { driver_number: number}, T>(records: R[], startMs: number, toPoint: (record: R) => T, toTime: (record: R) => number): Map<number, TimePoint<T>[]> {
    const driver = new Map<number, TimePoint<T>[]>()
    for (const record of records) {
        const t = toTime(record) - startMs
        let pos = driver.get(record.driver_number)
        if (!pos) {
            pos = []
            driver.set(record.driver_number, pos)
        }
        pos.push( {...toPoint(record), t} )
    }
    return driver
}

export type SectorPoint = TimePoint<{ duration: number, isPb: boolean, lapNumber: number }>  // duration in seconds, t in milliseconds

/**
 * One index per sector: "when did this driver cross the end of sector N, and how long did
 * that sector take". Built from RAW laps on purpose — an abandoned push lap has no
 * `lap_duration`, but its sectors were really driven and belong on the timing screen.
 * A lap enters the index only if every sector up to `sectorNumber` is present, because the
 * crossing time is their cumulative sum.
 */
export function buildSectorIndex(laps: Lap[], sessionStartMs: number, sectorNumber: 1 | 2 | 3): Map<number, SectorPoint[]> {
    const index = new Map<number, SectorPoint[]>()
    for (const lap of laps) {
        if (lap.date_start === null) {
            continue
        }
        const durations = [lap.duration_sector_1, lap.duration_sector_2, lap.duration_sector_3]
        let elapsed = 0
        // The last value assigned is this sector's own duration; it stays null if any
        // sector before it is missing, which is exactly when the lap must be skipped.
        let duration: number | null = null
        for (let i = 0; i < sectorNumber; i++) {
            const d = durations[i]
            if (d === null) {
                duration = null
                break
            }
            elapsed += d
            duration = d
        }
        if (duration === null) {
            continue
        }
        const t = Date.parse(lap.date_start) + elapsed * 1000 - sessionStartMs
        let points = index.get(lap.driver_number)
        if (!points) {
            points = []
            index.set(lap.driver_number, points)
        }
        points.push({ t, duration, isPb: false, lapNumber: lap.lap_number })
    }
    return index
}

export function searchLatestIndex<P extends {t: number}>(points: P[], cursorMs: number): number {
    let lo = 0;
    let hi = points.length - 1
    let found = -1
    while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2)
        if(points[mid].t <= cursorMs) {
            found = mid
            lo = mid+1
        } else {
            hi = mid - 1
        }
    } 
    return found
}

export function searchLatest<P extends {t: number}>(points: P[], cursorMs: number): P | null {
    const found = searchLatestIndex(points, cursorMs)
    return found === -1 ? null : points[found]  
}

export function latestAt<P extends {t: number}>(index: Map<number, P[]>, driverNumber: number, cursorMs: number): P | null {
    const points = index.get(driverNumber)
    if (!points) {
        return null
    }
    return searchLatest(points, cursorMs)
}

export function annotatePb<P extends {t: number, duration: number, isPb: boolean}>(index: Map<number, P[]>, boundaries?: number[]) { //function must calculate running minimum at array's order
    for (const points of index.values()) {
        let best = Infinity;
        let nextBoundary = 0
        for (const point of points) {
            while (boundaries && nextBoundary < boundaries.length && point.t >= boundaries[nextBoundary]){
                best = Infinity
                nextBoundary++
            }
            if (point.duration < best) {
                point.isPb = true
                best = point.duration
            } else point.isPb = false
        }
    }
}

export function buildSessionBest(completedLaps: CompletedLap[], startMs: number): {t: number, best: number, driverNumber: number, lapNumber: number}[] {
    const points = completedLaps.map(l => ({
        t: new Date(l.date_start).getTime() + l.lap_duration * 1000 - startMs,
        duration: l.lap_duration,
        driverNumber: l.driver_number,
        lapNumber: l.lap_number
    }))
    points.sort((a, b) => a.t - b.t)
    const result: {t: number, best: number, driverNumber: number, lapNumber: number}[] = []
    let best = Infinity
    for (const p of points) {
        if (p.duration < best) {
            best = p.duration
            result.push({t: p.t, best: p.duration, driverNumber: p.driverNumber, lapNumber: p.lapNumber}) // t in ms, duration in s
        }
    }
    return result
}

export function buildBestTimeline(idx: Map<number, SectorPoint[]>): BestPoint[] {
    const points = [...idx].flatMap(([key, value]) => value.map(v => ({
        driverNumber: key,
        duration: v.duration,
        t: v.t
    })))
    points.sort((a, b) => a.t - b.t)
    const result: {t: number, best: number, driverNumber: number}[] = []
    let best = Infinity
    for (const p of points) {
        if (p.duration < best) {
            best = p.duration
            result.push({t: p.t, best: p.duration, driverNumber: p.driverNumber}) // t in ms, duration in s
        }
    }
    return result
}

export function isCompletedLap(lap: Lap): lap is CompletedLap {
    return lap.lap_duration !== null && lap.date_start !== null
}

export function lapDateWindow(lap: CompletedLap): {dateFrom: string, dateTo: string}{
    const dateFrom = lap.date_start
    const dateTo = new Date(new Date(dateFrom).getTime() + lap.lap_duration * 1000).toISOString()
    return {dateFrom, dateTo}
}

export function buildLapMilestones(completedLaps: CompletedLap[], startMs: number): LapMilestone[] {
    const points = completedLaps.map(l => ({
        t: new Date(l.date_start).getTime() + l.lap_duration * 1000 - startMs,
        lapNumber: l.lap_number
    }))
    points.sort((a, b) => a.t - b.t)
    const laps: {t: number, lapNumber: number}[] = []
    let maxLap  = 0
    for (const p of points) {
        if (p.lapNumber > maxLap) {
            maxLap = p.lapNumber
            laps.push({t: p.t, lapNumber: p.lapNumber})
        }
    }
    return laps
}

export const LAP_THRESHOLD = 3

export function isDriverOut(lapIndex: Map<number, LapPoint[]>, lapMiletsones: LapMilestone[], driverNumber: number, cursorMs: number, lapThreshold: number): boolean {
    const lastLap = latestAt(lapIndex, driverNumber, cursorMs)
    const leaderAtLast = lastLap ? (searchLatest(lapMiletsones, lastLap.t)?.lapNumber ?? 0) : 0
    const leaderNow = searchLatest(lapMiletsones, cursorMs)?.lapNumber ?? 0
    return leaderNow - leaderAtLast > lapThreshold
}

export type DriverStatus = 'ON LAP' | 'OUT LAP' | 'IN PIT'

export const PUSH_LAP_FACTOR = 1.4
export const TIMED_LAP_FACTOR = 3 // its 3 to prevent throwing out slow laps in long tracks like Spa

export function isTimedLap(durationS: number, sessionBestS: number | null, factor: number): boolean {
    if(sessionBestS === null) {
        return true
    }
    return durationS <= sessionBestS * factor
}

export function driverStatus(laps: LapPoint[], cursorMs: number, sessionBestS: number | null): DriverStatus {
    if (laps.length === 0) {
        return 'IN PIT'
    }
    const idx = searchLatestIndex(laps, cursorMs)
    const current = laps[idx+1]
    if (!current) {
        return 'IN PIT'
    }
    const currentLapStart = current.t - current.duration * 1000
    if (currentLapStart >= cursorMs) {
        return 'IN PIT'
    } else if (current.isPitOutLap) {
        return 'OUT LAP'
    } else if (!isTimedLap(current.duration, sessionBestS, PUSH_LAP_FACTOR)) {
        return 'IN PIT'
    }
    return 'ON LAP'
}

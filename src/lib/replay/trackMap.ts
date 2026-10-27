import type { Location } from "../types/openf1";
import { searchLatestIndex, type CompletedLap, type TimePoint } from "./timeIndex";

/* This ratio must correspond with real issues when DB gave 
a lot less unique values than points itself so ratio might be << 0.5
while healthy data is mostly at 1.0 value in total*/
export const MIN_OUTLINE_UNIQUE_RATIO = 0.5

export type SectorBoundaries = [number, number]

type TrackTransform = {
    minX: number,
    maxY: number,
    scale: number,
    offsetX: number,
    offsetY: number
}

export type Point = {
    x: number,
    y: number
}

export function findFastestLap(completedLaps: CompletedLap[]): CompletedLap | null {
    let best: CompletedLap | null = null
    for (const lap of completedLaps) {
        if (best === null || lap.lap_duration < best?.lap_duration) {
            best = lap
        }
    }
    return best
}

export function computeTrackTransform(
    points: { x: number, y: number}[],
    viewBoxSize: number
): TrackTransform | null {
    if(points.length === 0) {
        return null
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (const p of points) {
        if(p.x < minX) {
            minX = p.x
        }
        if(p.x > maxX) {
            maxX = p.x
        }
        if(p.y < minY) {
            minY = p.y
        }
        if(p.y > maxY) {
            maxY = p.y
        }
    }
    const width = maxX - minX, height = maxY - minY
    const scale = viewBoxSize / Math.max(width, height)
    const offsetX = (viewBoxSize - width * scale) / 2, offsetY = (viewBoxSize - height * scale) / 2
    return {minX, maxY, scale, offsetX, offsetY}
}

export function applyTransform(p: Point, t: TrackTransform): Point {
    return { x: (p.x - t.minX) * t.scale + t.offsetX, y: (t.maxY - p.y) * t.scale + t.offsetY}
}

export function normalizeTrackPoints(
    points: Point[],
    viewBox: number
): { x: number, y: number }[] {
    const transform = computeTrackTransform(points, viewBox)
    if (transform === null) {
        return []
    }
    return points.map(p => applyTransform(p, transform))
}

export function findNearestIndex(points: Location[], targetMs: number): number {
    let bestIdx = 0, bestDiff = Infinity
    for (let i = 0; i < points.length; i++) {
        const diff = Math.abs(Date.parse(points[i].date) - targetMs)
        if (diff < bestDiff) {
            bestDiff = diff
            bestIdx = i
        }
    }
    return bestIdx
}

export function findSectorBoundaryIndexes(rawLocation: Location[], fastestLap: CompletedLap): SectorBoundaries | null {
    if(rawLocation.length === 0 || fastestLap.duration_sector_1 === null || fastestLap.duration_sector_2 === null) {
        return null
    }
    const t0 = Date.parse(fastestLap.date_start)
    const t1 = t0 + fastestLap.duration_sector_1 * 1000
    const t2 = t1 + fastestLap.duration_sector_2 * 1000
    return [findNearestIndex(rawLocation, t1), findNearestIndex(rawLocation, t2)]
}

export function boundaryTick(points: Point[], index: number, halfLen: number): { x1: number, y1: number, x2: number, y2: number} {
    const prev = points[Math.max(index - 1, 0)]
    const next = points[Math.min(index + 1, points.length - 1)]
    const dx = next.x - prev.x
    const dy = next.y - prev.y
    const len = Math.hypot(dx, dy)
    if(len === 0) {
        return { x1: points[index].x, y1: points[index].y, x2: points[index].x, y2: points[index].y}
    }
    const nx = -dy / len, ny = dx / len
    return { x1: points[index].x - nx*halfLen, y1: points[index].y - ny*halfLen, x2: points[index].x + nx*halfLen, y2: points[index].y + ny*halfLen}
}

export function carPositionAt(
    index: Map<number, TimePoint<Point>[]>, 
    driverNumber: number, cursorMs: number
): { x: number, y: number} | null {
    const points = index.get(driverNumber)
    if(!points) return null
    const i = searchLatestIndex(points, cursorMs)
    if (i === -1) return null
    const a = points[i]
    const b = points[i + 1]
    if (b === undefined || b.t === a.t) {
        return { x: a.x, y: a.y }
    } 
    const f = (cursorMs - a.t) / (b.t - a.t)
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f}
}

export function hasUsableOutline(points: Point[], minUniqueRatio: number): boolean {
    const total = points.length
    if (total === 0) {
        return false
    }
    const unique = new Set(points.map(p => `${p.x},${p.y}`))
    return unique.size / total > minUniqueRatio
}

export function buildSVGSegments(points: Point[], boundaries: SectorBoundaries | null): string[] {
    const toAttr = (pts: Point[]) => pts.map(p => `${p.x},${p.y}`).join(" ")
    if (points.length === 0) {
        return []
    }
    // Close the loop: the lap ends where it started, so the outline is a ring
    // and every visible gap is painted by a background-coloured tick.
    if(boundaries === null) {
        return [toAttr([...points, points[0]])]
    }
    // Segments share the boundary point — the visual gap is painted by the
    // background-coloured tick, so its size is constant on every track.
    const [i1, i2] = boundaries
    return [
        toAttr(points.slice(0, i1 + 1)),
        toAttr(points.slice(i1, i2 + 1)),
        toAttr([...points.slice(i2), points[0]])
    ]
}

export function buildTicks(points: Point[], boundaries: SectorBoundaries | null, tickLength: number): {x1: number, x2: number, y1: number, y2: number}[] {
    if (points.length < 2) {
        return []
    }
    // Start/finish cut always exists; sector cuts join it when data allows.
    const startFinish = boundaryTick(points, 0, tickLength)
    if (boundaries === null) {
        return [startFinish]
    }
    return [startFinish, ...boundaries.map((idx) => boundaryTick(points, idx, tickLength))]
}
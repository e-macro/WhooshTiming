import type { RaceControl } from "../types/openf1";
import { searchLatest, type TimePoint } from "./timeIndex";

export type SegmentMilestone = 
    { 
        t: number, 
        segment: 1 | 2 | 3
    }
export type RunningPeriod = { start: number, end: number | null}
export const isStarted = (m: string) => m === 'SESSION STARTED'
export const isStopped = (m: string) => m === 'SESSION ABORTED' || m === 'SESSION FINISHED'
const SPRINT_QUALI_MS = [12, 10, 8].map(num => num * 60 * 1000)
const QUALI_MS = [18, 15, 12].map(num => num * 60 * 1000)

export function buildQualiSegments(messages: RaceControl[], startMs: number): SegmentMilestone[] {
    const points = messages.flatMap(msg => 
        msg.qualifying_phase === null
            ? []
            : [{
        t: new Date(msg.date).getTime() - startMs,
        segment: msg.qualifying_phase
    }])
    points.sort((a, b) => a.t - b.t)
    const segments: SegmentMilestone[] = [{t: 0, segment: 1}]
    let currentSeg = 1
    for (const p of points) {
        const next = p.segment
        if(next !== null && next !== currentSeg) {
            segments.push({ t: p.t, segment: next})
            currentSeg = next
        }
    }
    return segments
}

export function buildRunningPeriods(messages: RaceControl[], startMs: number): RunningPeriod[] {
    const points = messages.filter(msg => msg.category === 'SessionStatus').map(msg => ({
        message: msg.message,
        t: new Date(msg.date).getTime() - startMs
    }))
    points.sort((a, b) => a.t - b.t)
    const periods: RunningPeriod[] = []
    let open: number | null = null
    for (const p of points) {
        if(isStarted(p.message)) {
            if (open === null) {
                open = p.t
            }
        }
        if(isStopped(p.message)) {
            if (open !== null) {
                periods.push({ start: open, end: p.t })
                open = null
            }
        }
    }
    if (open !== null) {
        periods.push({start: open, end: null})
    }
    return periods
}

export function buildSegmentFinishes(messages: RaceControl[], startMs: number): TimePoint[] {
    const finishes: TimePoint[] = messages
    .filter(msg => msg.message === 'SESSION FINISHED')
    .map(msg => ({t : new Date(msg.date).getTime() - startMs}))
    finishes.sort((a, b) => a.t - b.t)
    return finishes
}

export function runningTimeMs(periods: RunningPeriod[], segmentStartMs: number, cursorMs: number): number {
    let cross = 0
    for(const period of periods) {
        cross += Math.max(0, Math.min(period.end ?? cursorMs, cursorMs) - Math.max(period.start, segmentStartMs))
    }
    return cross
}

export function isSegmentOver(finishes: TimePoint[], segmentStartMs: number, cursorMs: number): boolean {
    const finishTime = searchLatest(finishes, cursorMs)
    if(finishTime === null) {
        return false
    }
    return segmentStartMs <= finishTime.t
}

export function qualifyingDurationMs(periods: RunningPeriod[], sessionName: string, segment: SegmentMilestone, finishes: TimePoint[], cursorMs: number): number {
    if(isSegmentOver(finishes, segment.t, cursorMs)) {
        return 0
    }
    const runningTime = runningTimeMs(periods, segment.t, cursorMs)
    if(sessionName === 'Sprint Qualifying') {
        return Math.max(0, (SPRINT_QUALI_MS[segment.segment-1]) - runningTime)
    }
    return Math.max(0, (QUALI_MS[segment.segment-1]) - runningTime)
}
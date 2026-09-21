import { useMemo } from "react";
import type { Interval, Lap, Pit, Position, Stint } from "../types/openf1";
import { annotatePb, buildLapMilestones, buildSectorIndex, buildSessionBest, buildTimeIndex, isTimedLap, TIMED_LAP_FACTOR, type CompletedLap } from "../replay/timeIndex";
import { buildStintIndex } from "../replay/stints";

export function useSessionIndexes(positions: Position[], intervals: Interval[], laps:Lap[], pits: Pit[], stints: Stint[], sessionStartMs: number) {
    const positionIndex = useMemo(() => buildTimeIndex(positions, sessionStartMs, r => ({position: r.position}), r => new Date(r.date).getTime()), [positions, sessionStartMs])
    const intervalIndex = useMemo(() => buildTimeIndex(intervals, sessionStartMs, r => ({ gap: r.gap_to_leader, interval: r.interval}), r => new Date(r.date).getTime()), [intervals, sessionStartMs])
    const completedLaps = useMemo(() => laps.filter((lap): lap is CompletedLap => lap.lap_duration !== null && lap.date_start !== null), [laps])
    const lapIndex = useMemo(() => {
        const idx = buildTimeIndex(completedLaps, sessionStartMs, r => ({duration: r.lap_duration, lapNumber: r.lap_number, isPb: false, isPitOutLap: r.is_pit_out_lap}), r => new Date(r.date_start).getTime() + r.lap_duration * 1000)
        annotatePb(idx)
        return idx
    }, [completedLaps, sessionStartMs])
    // Built from raw laps, not completedLaps: an abandoned push lap has no lap_duration
    // but its sectors were really driven.
    const sector1Index = useMemo(() => buildSectorIndex(laps, sessionStartMs, 1), [laps, sessionStartMs])
    const sector2Index = useMemo(() => buildSectorIndex(laps, sessionStartMs, 2), [laps, sessionStartMs])
    const sector3Index = useMemo(() => buildSectorIndex(laps, sessionStartMs, 3), [laps, sessionStartMs])
    const pbIndex = useMemo(() => new Map([...lapIndex].map(([key, value]) => [key, value.filter(v => v.isPb)])),[lapIndex])
    const sessionBest = useMemo(() => buildSessionBest(completedLaps, sessionStartMs), [completedLaps, sessionStartMs])
    const bestTime = sessionBest[sessionBest.length - 1]?.best ?? null
    const timedLapIndex = useMemo(() => new Map([...lapIndex].map(([key, value]) => [key, value.filter(v => isTimedLap(v.duration, bestTime, TIMED_LAP_FACTOR))])),[lapIndex, bestTime])
    const pitIndex = useMemo(() => buildTimeIndex(pits, sessionStartMs, r => ({pitDuration: r.pit_duration}), r => new Date(r.date).getTime() - r.pit_duration * 1000), [pits, sessionStartMs])
    const stintIndex = useMemo(() => buildStintIndex(stints), [stints])
    const lapMilestones = useMemo(() => buildLapMilestones(completedLaps, sessionStartMs), [completedLaps, sessionStartMs])
    return { positionIndex, intervalIndex, lapIndex, sector1Index, sector2Index, sector3Index, pbIndex, sessionBest, completedLaps, pitIndex, timedLapIndex, stintIndex, lapMilestones }
}
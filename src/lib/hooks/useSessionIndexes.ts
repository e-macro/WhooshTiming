import { useMemo } from "react";
import type { Interval, Lap, Pit, Position, RaceControl, Stint } from "../types/openf1";
import { annotatePb, buildBestTimeline, buildLapMilestones, buildSectorIndex, buildSessionBest, buildTimeIndex, isTimedLap, TIMED_LAP_FACTOR, type CompletedLap } from "../replay/timeIndex";
import { buildStintIndex } from "../replay/stints";
import { buildSegmentFinishes, buildQualiSegments, buildRunningPeriods } from "../replay/qualifying";

export function useSessionIndexes(positions: Position[], intervals: Interval[], laps:Lap[], pits: Pit[], stints: Stint[], raceControl: RaceControl[], sessionStartMs: number) {
    const positionIndex = useMemo(() => buildTimeIndex(positions, sessionStartMs, r => ({position: r.position}), r => new Date(r.date).getTime()), [positions, sessionStartMs])
    const intervalIndex = useMemo(() => buildTimeIndex(intervals, sessionStartMs, r => ({ gap: r.gap_to_leader, interval: r.interval}), r => new Date(r.date).getTime()), [intervals, sessionStartMs])
    const completedLaps = useMemo(() => laps.filter((lap): lap is CompletedLap => lap.lap_duration !== null && lap.date_start !== null), [laps])
    const segmentMilestones = useMemo(() => buildQualiSegments(raceControl, sessionStartMs), [raceControl, sessionStartMs])
    const segmentPeriods = useMemo(() => buildRunningPeriods(raceControl, sessionStartMs), [raceControl, sessionStartMs])
    const segmentStarts = useMemo(() => segmentMilestones.map(s => s.t), [segmentMilestones])
    const segmentFinishes = useMemo(() => buildSegmentFinishes(raceControl, sessionStartMs), [raceControl, sessionStartMs])
    const lapIndex = useMemo(() => {
        const idx = buildTimeIndex(completedLaps, sessionStartMs, r => ({duration: r.lap_duration, lapNumber: r.lap_number, isPb: false, isPitOutLap: r.is_pit_out_lap}), r => new Date(r.date_start).getTime() + r.lap_duration * 1000)
        annotatePb(idx, segmentStarts)
        return idx
    }, [completedLaps, sessionStartMs, segmentStarts])
    // Built from raw laps, not completedLaps: an abandoned push lap has no lap_duration
    // but its sectors were really driven.
    const sector1Index = useMemo(() => {
        const idx = buildSectorIndex(laps, sessionStartMs, 1)
        annotatePb(idx)
        return idx
    }, [laps, sessionStartMs])
    const sector1Best = useMemo(() => buildBestTimeline(sector1Index), [sector1Index])
    const sector2Index = useMemo(() => {
        const idx = buildSectorIndex(laps, sessionStartMs, 2)
        annotatePb(idx)
        return idx
    }, [laps, sessionStartMs])
    const sector2Best = useMemo(() => buildBestTimeline(sector2Index), [sector2Index])
    const sector3Index = useMemo(() => {
        const idx = buildSectorIndex(laps, sessionStartMs, 3)
        annotatePb(idx)
        return idx
    }, [laps, sessionStartMs])
    const sector3Best = useMemo(() => buildBestTimeline(sector3Index), [sector3Index])
    const sectors = useMemo(() => ([
        { index: sector1Index, best: sector1Best },
        { index: sector2Index, best: sector2Best },
        { index: sector3Index, best: sector3Best },
    ]), [sector1Best, sector1Index, sector2Best, sector2Index, sector3Best, sector3Index])
    const pbIndex = useMemo(() => new Map([...lapIndex].map(([key, value]) => [key, value.filter(v => v.isPb)])),[lapIndex])
    const sessionBest = useMemo(() => buildSessionBest(completedLaps, sessionStartMs), [completedLaps, sessionStartMs])
    const bestTime = sessionBest[sessionBest.length - 1]?.best ?? null
    const timedLapIndex = useMemo(() => new Map([...lapIndex].map(([key, value]) => [key, value.filter(v => isTimedLap(v.duration, bestTime, TIMED_LAP_FACTOR))])),[lapIndex, bestTime])
    const pitIndex = useMemo(() => buildTimeIndex(pits, sessionStartMs, r => ({pitDuration: r.pit_duration}), r => new Date(r.date).getTime() - r.pit_duration * 1000), [pits, sessionStartMs])
    const stintIndex = useMemo(() => buildStintIndex(stints), [stints])
    const lapMilestones = useMemo(() => buildLapMilestones(completedLaps, sessionStartMs), [completedLaps, sessionStartMs])
    return { positionIndex, intervalIndex, lapIndex, sector1Index, sector1Best, sector2Index, sector2Best, sector3Index, sector3Best, sectors, pbIndex, sessionBest, completedLaps, pitIndex, timedLapIndex, stintIndex, lapMilestones, segmentMilestones, segmentPeriods, segmentFinishes }
}

import type { SegmentMilestone } from "../replay/qualifying";
import { stintAt, type Compound, type StintIndex } from "../replay/stints";
import { isCompletedLap, searchLatest, type CompletedLap } from "../replay/timeIndex";
import { findFastestLap } from "../replay/trackMap";
import type { Lap } from "../types/openf1";
import type { SessionType } from "../types/session";

export type ModeChoice = 
    | { mode: 'lapNumber', number: number}
    | { mode: 'fastest' }

export function selectLaps(laps: Lap[], choice: ModeChoice): Map<number, CompletedLap> {
    const completedLaps = laps.filter(isCompletedLap)
    switch(choice.mode) {
        case('lapNumber'): {
            const completedLapsN = completedLaps.filter(l => l.lap_number === choice.number)
            return new Map(completedLapsN.map(i => [i.driver_number, i]))
        }
        case('fastest'): {
            const lapsByDriver = Map.groupBy(completedLaps, ({driver_number}) => driver_number)
            const fastestLaps = new Map<number, CompletedLap>()
            for(const [driverNumber, driverLaps] of lapsByDriver) {
                const fastestLap = findFastestLap(driverLaps)
                // groupBy never yields empty groups, so this never fires — it only narrows the type for set()
                if (fastestLap === null) { 
                    continue
                }
                fastestLaps.set(driverNumber, fastestLap)
            }
            return fastestLaps
        }
        default: {
            const unhandled: never = choice
            throw new Error(`Unknown mode choice: ${JSON.stringify(unhandled)}`)
        }
    }
}

export function fastestLapNumber(laps: Lap[], driverNumber: number): number | null {
    const fastestLap = selectLaps(laps, {mode: 'fastest'}).get(driverNumber)
    if (fastestLap === undefined) {
        return null
    }
    return fastestLap.lap_number
}

export function defaultModeChoice(sessionType: SessionType, laps: Lap[], firstActiveDriver: number | undefined): ModeChoice {
    if(sessionType !== 'Race' || firstActiveDriver === undefined) {
        return {mode: 'fastest'}
    }
    const lapNumber = fastestLapNumber(laps, firstActiveDriver)
    if (lapNumber === null) {
        return {mode: 'fastest'}
    }
    return {mode: 'lapNumber', number: lapNumber}
}

export function pickSegmentLaps(laps: Lap[], milestones: SegmentMilestone[], sessionStartMs: number, segmentNumber: SegmentMilestone['segment']): CompletedLap[] {
    const completedLaps = laps.filter(isCompletedLap)
    return completedLaps.filter(l => {
        const lapStartMs = new Date(l.date_start).getTime() - sessionStartMs
        const milestone = searchLatest(milestones, lapStartMs)
        if(milestone === null) {
            return false
        }
        return milestone.segment === segmentNumber
    })
}

export function pickCompoundLaps<T extends Pick<Lap, 'driver_number' | 'lap_number'>>(laps: T[], index: StintIndex, compound: Compound): T[] {
    return laps.filter(l => {
        const stint = stintAt(index, l.driver_number, l.lap_number)
        if (stint === null) {
            return false
        }
        return stint.compound === compound
    })
}


/** Lap time (s) by lap number for one driver — labels the lap list, so a long run reads at a glance. */
export function lapTimesOf(laps: Lap[], driverNumber: number | undefined): Map<number, number> {
    const times = new Map<number, number>()
    for (const lap of laps) {
        if (lap.driver_number === driverNumber && lap.lap_duration !== null) {
            times.set(lap.lap_number, lap.lap_duration)
        }
    }
    return times
}

import type { Lap, RaceControl } from "../types/openf1";

const DELETED_TIME_RE = /CAR (\d+) \(\w+\) TIME (\d+):(\d+\.\d+) DELETED/

function formatLapKey(driverNumber: number, lapSeconds: number) : string {
    return `${driverNumber}:${Math.round(lapSeconds * 1000)}`
}

export function withoutDeletedLaps(laps: Lap[], messages: RaceControl['message'][]): Lap[] {
    const deletedKeys = messages.flatMap(m => {
        const match = m.match(DELETED_TIME_RE)
        return match ? [formatLapKey(Number(match[1]), Number(match[2])*60+Number(match[3]))] : []
    })
    const deleted = new Set(deletedKeys)
    return laps.filter(l => {
        if (l.lap_duration === null) {
            return true
        }
        const lapKey = formatLapKey(l.driver_number, l.lap_duration)
        return !deleted.has(lapKey)
    })
}
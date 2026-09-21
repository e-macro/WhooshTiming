import type { Lap, Position } from "../types/openf1";

export function toDuration(positions: Pick<Position, 'date'>[], laps: Pick<Lap, 'lap_duration' | 'date_start'>[], sessionStartMs: number): number {
    let max = sessionStartMs
    for(const pos of positions) {
        const positionDate = new Date(pos.date).getTime()
        if(Number.isNaN(positionDate)) {
            continue
        }
        if (positionDate > max) max = positionDate
    }
    for(const lap of laps) {
        if(lap.lap_duration === null || lap.date_start === null) {
            continue
        }
        const lapStartMs = new Date(lap.date_start).getTime()
        if (Number.isNaN(lapStartMs)) {
            continue
        }
        const t = (lap.lap_duration*1000)+(lapStartMs)
        if(t>max) max = t
    }
    return max - sessionStartMs
}
import { searchLatestIndex } from "../replay/timeIndex";
import type { CarData } from "../types/openf1";

const KMH_TO_MS = 3.6

//expects car_data to be already sorted chronologically
export function toDistance( data: Pick<CarData, 'date' | 'speed'>[]): number[] {
    if(data.length === 0) {
        return []
    }
    const distances: number[] = [0]
    let distance = 0
    for(let i = 1; i < data.length; i++) {
        const dt = Date.parse(data[i].date) - Date.parse(data[i-1].date)
        const speed = (data[i].speed + data[i-1].speed) / 2
        distance += (speed / KMH_TO_MS) * (dt / 1000)
        distances.push(distance)
    }
    return distances
}

export function toLapFraction( distances: number[]): number[] {
    if(distances.length === 0) {
        return []
    }
    const lastIdx = distances.length - 1
    if(distances[lastIdx] === 0) {
        return Array.from({ length: distances.length }, () => 0)
    } 
    const fractionedDistances: number[] = [0]
    for(let i = 1; i < distances.length; i++) {
        const frac = distances[i] / distances[lastIdx]
        fractionedDistances.push(frac)
    }
    return fractionedDistances
}

//expects timeSeries and fractions array to be sorted in ascending order chronologically and equalled by indexes
export function lapFractionAt( timeSeries: {t: number}[], fractions: number[], lapMomentMs: number): number | null {
    const idx = searchLatestIndex(timeSeries, lapMomentMs)
    if(idx === -1) {
        return null
    }
    return fractions[idx]
}
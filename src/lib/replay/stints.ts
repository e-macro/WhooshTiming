import type { Stint } from "../types/openf1";

export type StintIndex = Map<number, Stint[]>
const COMPOUNDS = ['SOFT', 'MEDIUM', 'HARD', 'INTERMEDIATE', 'WET'] as const
export type Compound = typeof COMPOUNDS[number]

export function buildStintIndex(stints: Stint[]): StintIndex {
    const index: StintIndex = new Map()
    for (const stint of stints) {
        let stintList = index.get(stint.driver_number)
        if(!stintList) {
            stintList = []
            index.set(stint.driver_number, stintList)
        }
        stintList.push(stint)
    }
    for (const stintList of index.values()) {
        stintList.sort((a, b) => a.lap_start - b.lap_start)
    }
    return index
}

export function stintAt(index: StintIndex, driverNumber: number, currentLap: number): Stint | null {
    const stintList = index.get(driverNumber)
    if(!stintList) {
        return null
    }
    const found = stintList.find(s => currentLap >= s.lap_start && (s.lap_end === null || currentLap <= s.lap_end))
    return found ?? null
}

export function findCompounds(stints: Stint[]): Compound[] {
    const compounds = new Set(stints.map(s => s.compound))
    return COMPOUNDS.filter(c => compounds.has(c))
}


import { describe, expect, it } from "vitest";
import { buildStintIndex, findCompounds, stintAt } from "./stints";
import { makeStint } from "./testFactories";

describe('stintAt', () => {
    it('finds stint at a certain lap number', () => {
        const stints = [
            makeStint(),
            makeStint({lap_start: 21, lap_end: 45, compound: 'MEDIUM', stint_number: 2}),
            makeStint({lap_start: 46, lap_end: null, compound: 'HARD', stint_number: 3})
            
        ]
        const index = buildStintIndex(stints)
        expect(stintAt(index, 1, 20)?.lap_end).toBe(20)
        expect(stintAt(index, 1, 100)?.compound).toBe('HARD')
        expect(stintAt(index, 1, 21)?.lap_start).toBe(21)
        expect(stintAt(index, 99, 5)).toBe(null)
        expect(stintAt(index, 1, 0)).toBe(null)
    })
})

describe('findCompounds', () => {
    it('lists the compounds in tyre order, not in API order (Monza 2025 FP2)', () => {
        // The API returns MEDIUM and HARD stints first; SOFT only shows up mid-session.
        const stints = [
            makeStint({ driver_number: 4, compound: 'MEDIUM', lap_start: 1, lap_end: 5 }),
            makeStint({ driver_number: 16, compound: 'HARD', lap_start: 1, lap_end: 5 }),
            makeStint({ driver_number: 4, compound: 'SOFT', lap_start: 8, lap_end: 11 }),
        ]
        expect(findCompounds(stints)).toEqual(['SOFT', 'MEDIUM', 'HARD'])
    })
    it('lists each compound once however many stints use it', () => {
        const stints = [
            makeStint({ driver_number: 4, compound: 'SOFT' }),
            makeStint({ driver_number: 16, compound: 'SOFT' }),
            makeStint({ driver_number: 12, compound: 'SOFT' }),
        ]
        expect(findCompounds(stints)).toEqual(['SOFT'])
    })
    it('orders wet-weather compounds too (Interlagos 2024 race)', () => {
        const stints = [
            makeStint({ compound: 'WET' }),
            makeStint({ compound: 'INTERMEDIATE' }),
        ]
        expect(findCompounds(stints)).toEqual(['INTERMEDIATE', 'WET'])
    })
    it('leaves out compounds it does not know (UNKNOWN on test days)', () => {
        const stints = [
            makeStint({ compound: 'UNKNOWN' }),
            makeStint({ compound: 'HARD' }),
        ]
        expect(findCompounds(stints)).toEqual(['HARD'])
    })
    it('gives nothing for a session without stints', () => {
        expect(findCompounds([])).toEqual([])
    })
})

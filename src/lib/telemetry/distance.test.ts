import { describe, expect, it } from "vitest";
import { lapFractionAt, toDistance, toLapFraction } from "./distance";
import { atSec } from "../replay/testFactories";

describe('toDistance', () => {
    it('returns an empty array on no data', () => {
        expect(toDistance([])).toEqual([])
    })
    it('reutrns [0] for only 1 record', () => {
        expect(toDistance([{date: atSec(0), speed: 0}])).toEqual([0])
    })
    it('second record is its speed on both entry record speeds are equal', () => {
        const records = [
            { date: atSec(0), speed: 100 },
            { date: atSec(3.6), speed: 100 }
        ]
        expect(toDistance(records)).toEqual([0, 100])
    })
    it('gives float value on variable speed changes', () => {
        const records = [
            { date: atSec(0), speed: 300 },
            { date: atSec(0.28), speed: 200 }
        ]
        expect(toDistance(records)[1]).toBeCloseTo(19.44)
    })
    it('counts uneven time steps', () => {
        const records = [
            { date: atSec(0), speed: 100 },
            { date: atSec(1), speed: 200 },
            { date: atSec(3), speed: 340 },
        ]
        expect(toDistance(records)[1]).toBeCloseTo(41.67)
        expect(toDistance(records)[2]).toBeCloseTo(191.67)
    })
    it('does not add distance if car is not moving', () => {
        const records = [
            { date: atSec(0), speed: 100 },
            { date: atSec(3.6), speed: 100 },
            { date: atSec(7.2), speed: 0 },
            { date: atSec(10.8), speed: 0 },
        ]
        expect(toDistance(records)).toEqual([0, 100, 150, 150])
    })
})

describe('toLapFraction', () => {
    it('returns an empty array on empty entry', () => {
        expect(toLapFraction([])).toEqual([])
    })
    it('returns array of fractioned by last record value distances', () => {
        expect(toLapFraction([0, 50, 100])).toEqual([0, 0.5, 1])
    })
    it('if all zeros - gives all zero array', () => {
        expect(toLapFraction([0, 0, 0, 0, 0])).toEqual([0, 0, 0, 0, 0])
    })
})

describe('lapFractionAt', () => {
    it('returns null if moment is earlier than first record', () => {
        expect(lapFractionAt([{t: 2}, {t: 3}, {t: 4}], [0, 0.5, 1], 1)).toEqual(null)
    })
    it('if moment exact on record - returns its record fraction', () => {
        expect(lapFractionAt([{t: 2}, {t: 3}, {t: 4}], [0, 0.5, 1], 4)).toEqual(1)
    })
    it('if moment is between records - returns the previous fraction', () => {
        expect(lapFractionAt([{t: 2}, {t: 3}, {t: 4}, {t: 5}], [0, 0.25, 0.5, 1], 3.5)).toEqual(0.25)
    })
    it('returns last record if moment is later than that', () => {
        expect(lapFractionAt([{t: 2}, {t: 3}, {t: 4}, {t: 5}], [0, 0.25, 0.5, 1], 6)).toEqual(1)
    })
})
import { describe, expect, it } from "vitest";
import { atSec, makeLap, makePosition, START } from "./testFactories";
import { toDuration } from "./duration";

describe('toDuration', () => {
    const positions = [
            makePosition({date: atSec(0)}),
            makePosition({date: atSec(50)}),
            makePosition({date: atSec(150)}),
            makePosition({date: atSec(450)}),
            makePosition({date: atSec(950)})
        ]
    it('returns time of last event if it happened later than last position date', () => {
        const laps = [
            makeLap({date_start: atSec(0)}),
            makeLap({date_start: atSec(100), lap_duration: 100}),
            makeLap({date_start: atSec(200), lap_duration: 100}),
            makeLap({date_start: atSec(500), lap_duration: 300}),
            makeLap({date_start: atSec(900), lap_duration: 500})
        ]
        expect(toDuration(positions, laps, START)).toBe(1400000)
    })
    it('returns last position date if it happened after last lap date', () => {
        const laps = [
            makeLap({date_start: atSec(0)}),
            makeLap({date_start: atSec(40)}),
            makeLap({date_start: atSec(100)}),
            makeLap({date_start: atSec(400)}),
            makeLap({date_start: atSec(900)})
        ]
        expect(toDuration(positions, laps, START)).toBe(950000)
    })
    it('returns 0 on empty entries', () => {
        expect(toDuration([], [], START)).toBe(0)
    })
    it('returns 0 if lap durations are null', () => {
        const laps = [
            makeLap({date_start: atSec(0), lap_duration: null}),
            makeLap({date_start: atSec(40), lap_duration: null}),
            makeLap({date_start: atSec(100), lap_duration: null}),
            makeLap({date_start: atSec(400), lap_duration: null}),
            makeLap({date_start: atSec(900), lap_duration: null})
        ]
        expect(toDuration([], laps, START)).toBe(0)
    })
    it('On mixed entries returns maximum anyways', () => {
        const mixedPositionsUp = [
            makePosition({date: atSec(100)}),
            makePosition({date: atSec(50)}),
            makePosition({date: atSec(400)}),
            makePosition({date: atSec(320)}),
            makePosition({date: atSec(10)})
        ] // position date after lap date
        const mixedPositionsDown = [
            makePosition({date: atSec(100)}),
            makePosition({date: atSec(50)}),
            makePosition({date: atSec(200)}),
            makePosition({date: atSec(250)}),
            makePosition({date: atSec(10)})
        ] // position date before lap date
        const laps = [
            makeLap({date_start: atSec(30)}),
            makeLap({date_start: atSec(70)}),
            makeLap({date_start: atSec(350)}),
            makeLap({date_start: atSec(200)}),
            makeLap({date_start: atSec(90)})
        ]
        expect(toDuration(mixedPositionsUp, laps, START)).toBe(400000)
        expect(toDuration(mixedPositionsDown, laps, START)).toBe(350000)
    })
})
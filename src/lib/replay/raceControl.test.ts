import { describe, it, expect } from "vitest"
import { makeLap } from "./testFactories"
import { withoutDeletedLaps } from "./raceControl"

// Real race_control texts from Austin 2025 Qualifying (session_key 9884).
const STR_DELETED = 'CAR 18 (STR) TIME 1:33.878 DELETED - TRACK LIMITS AT TURN 12 LAP 7 16:27:44'
const LAW_DELETED = 'CAR 30 (LAW) TIME 1:33.748 DELETED - TRACK LIMITS AT TURN 19 LAP 14 16:50:31'
const NOR_DELETED = 'CAR 4 (NOR) TIME 2:00.293 DELETED - TRACK LIMITS AT TURN 9 LAP 5 16:21:37'
const ALB_LAP_DELETED = 'CAR 23 (ALB) LAP DELETED - TRACK LIMITS AT TURN 12 LAP 4 16:17:11 (PIT)'
const GAS_NEXT_LAP_PIT = 'CAR 10 (GAS) LAP DELETED - TRACK LIMITS AT TURN 20 (NEXT LAP PIT)'
// Real format from the 2025 survey: a deletion with a two-digit minute and no `LAP N` part.
const VER_NEXT_LAP = 'CAR 1 (VER) TIME 10:27.997 DELETED - TRACK LIMITS AT TURN 12 (NEXT LAP)'

const keyOf = (laps: { driver_number: number, lap_number: number }[]) =>
    laps.map(l => `${l.driver_number}/${l.lap_number}`)

describe('withoutDeletedLaps', () => {
    it('removes the lap whose time was deleted and keeps the rest (Stroll, Austin 2025 Q1)', () => {
        const laps = [
            makeLap({ driver_number: 18, lap_number: 3, lap_duration: 94.54 }),
            makeLap({ driver_number: 18, lap_number: 6, lap_duration: 93.878 }),
            makeLap({ driver_number: 18, lap_number: 7, lap_duration: 124.344 }),
        ]
        expect(keyOf(withoutDeletedLaps(laps, [STR_DELETED]))).toEqual(['18/3', '18/7'])
    })

    it('matches a time whose float maths is inexact (1:33.748 → 93747.999… ms)', () => {
        const laps = [
            makeLap({ driver_number: 30, lap_number: 13, lap_duration: 93.748 }),
            makeLap({ driver_number: 30, lap_number: 15, lap_duration: 94.012 }),
        ]
        expect(keyOf(withoutDeletedLaps(laps, [LAW_DELETED]))).toEqual(['30/15'])
    })

    it('converts minutes into seconds, including two-digit minutes', () => {
        const laps = [
            makeLap({ driver_number: 4, lap_number: 4, lap_duration: 120.293 }),
            makeLap({ driver_number: 1, lap_number: 2, lap_duration: 627.997 }),
            makeLap({ driver_number: 1, lap_number: 3, lap_duration: 92.51 }),
        ]
        expect(keyOf(withoutDeletedLaps(laps, [NOR_DELETED, VER_NEXT_LAP]))).toEqual(['1/3'])
    })

    it('only removes the lap of the driver named in the message', () => {
        const laps = [
            makeLap({ driver_number: 18, lap_number: 6, lap_duration: 93.878 }),
            makeLap({ driver_number: 81, lap_number: 6, lap_duration: 93.878 }),
        ]
        expect(keyOf(withoutDeletedLaps(laps, [STR_DELETED]))).toEqual(['81/6'])
    })

    it('ignores LAP DELETED messages without a time', () => {
        const laps = [
            makeLap({ driver_number: 23, lap_number: 3, lap_duration: 95.1 }),
            makeLap({ driver_number: 10, lap_number: 10, lap_duration: 94.2 }),
        ]
        expect(keyOf(withoutDeletedLaps(laps, [ALB_LAP_DELETED, GAS_NEXT_LAP_PIT]))).toEqual(['23/3', '10/10'])
    })

    it('ignores messages that are not deletions', () => {
        const laps = [makeLap({ driver_number: 18, lap_number: 6, lap_duration: 93.878 })]
        const messages = [
            'GREEN LIGHT - PIT EXIT OPEN',
            'WAVED BLUE FLAG FOR CAR 18 (STR) TIMED AT 16:27:44',
            'CAR 18 (STR) TIME 1:33.878 REINSTATED',
        ]
        expect(keyOf(withoutDeletedLaps(laps, messages))).toEqual(['18/6'])
    })

    it('keeps laps without a time', () => {
        const laps = [
            makeLap({ driver_number: 18, lap_number: 1, lap_duration: null }),
            makeLap({ driver_number: 18, lap_number: 6, lap_duration: 93.878 }),
        ]
        expect(keyOf(withoutDeletedLaps(laps, [STR_DELETED]))).toEqual(['18/1'])
    })

    it('returns every lap when there are no messages', () => {
        const laps = [
            makeLap({ driver_number: 18, lap_number: 6, lap_duration: 93.878 }),
            makeLap({ driver_number: 30, lap_number: 13, lap_duration: 93.748 }),
        ]
        expect(withoutDeletedLaps(laps, [])).toEqual(laps)
    })

    it('does not mutate the input array', () => {
        const laps = [
            makeLap({ driver_number: 18, lap_number: 3, lap_duration: 94.54 }),
            makeLap({ driver_number: 18, lap_number: 6, lap_duration: 93.878 }),
        ]
        const before = [...laps]
        withoutDeletedLaps(laps, [STR_DELETED])
        expect(laps).toEqual(before)
    })
})

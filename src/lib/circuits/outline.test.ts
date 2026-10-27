import { describe, expect, it } from "vitest"
import { makeSession } from "../replay/testFactories"
import type { Session } from "../types/openf1"
import { getOutlineCandidates } from "./outline"

const session = (session_key: number, session_name: string, date_end: string, overrides: Partial<Session> = {}) =>
    makeSession({ session_key, session_name, date_end, ...overrides })

const keys = (sessions: Session[]) => sessions.map(s => s.session_key)

// Madring (circuit_key 153) as the API returns it: a new circuit in 2026, next weekend already listed for 2027.
const MADRING = [
    session(11362, 'Practice 1', '2026-09-11T12:30:00+00:00'),
    session(11363, 'Practice 2', '2026-09-11T16:00:00+00:00'),
    session(11364, 'Practice 3', '2026-09-12T11:30:00+00:00'),
    session(11365, 'Qualifying', '2026-09-12T15:00:00+00:00'),
    session(11369, 'Race', '2026-09-13T15:00:00+00:00'),
    session(92713241, 'Practice 1', '2027-09-10T11:00:00+00:00'),
    session(92713242, 'Practice 2', '2027-09-10T14:00:00+00:00'),
    session(92713243, 'Practice 3', '2027-09-11T11:00:00+00:00'),
    session(92713244, 'Qualifying', '2027-09-11T14:00:00+00:00'),
    session(92713245, 'Race', '2027-09-12T15:00:00+00:00'),
]

describe('getOutlineCandidates', () => {
    it('has nothing before the first session of a new circuit', () => {
        expect(getOutlineCandidates(MADRING, Date.parse('2026-09-11T10:00:00Z'))).toEqual([])
    })

    it('falls back to practice during the first weekend, newest practice first', () => {
        // After FP2, before FP3
        expect(keys(getOutlineCandidates(MADRING, Date.parse('2026-09-11T18:00:00Z')))).toEqual([11363, 11362])
    })

    it('puts qualifying first as soon as it has run', () => {
        expect(keys(getOutlineCandidates(MADRING, Date.parse('2026-09-12T16:00:00Z')))).toEqual([11365, 11364, 11363])
    })

    it('prefers last year\'s qualifying over a newer practice', () => {
        // 2027 weekend, after FP1: Practice 1 2027 is the newest session, but qualifying outranks it
        expect(keys(getOutlineCandidates(MADRING, Date.parse('2027-09-10T12:00:00Z')))).toEqual([11365, 11364, 11363])
    })

    it('uses sprint qualifying on a sprint weekend before the main qualifying has run', () => {
        // Sprint format order: Practice 1 → Sprint Qualifying → Sprint → Qualifying → Race
        const sprintWeekend = [
            session(1, 'Practice 1', '2026-05-01T17:30:00+00:00'),
            session(2, 'Sprint Qualifying', '2026-05-01T21:15:00+00:00'),
            session(3, 'Sprint', '2026-05-02T17:00:00+00:00'),
            session(4, 'Qualifying', '2026-05-02T21:00:00+00:00'),
        ]
        expect(keys(getOutlineCandidates(sprintWeekend, Date.parse('2026-05-02T12:00:00Z')))).toEqual([2, 1])
        expect(keys(getOutlineCandidates(sprintWeekend, Date.parse('2026-05-03T00:00:00Z')))).toEqual([4, 2, 1])
    })

    it('orders sessions with the same name by freshness', () => {
        const austin = [
            session(9207, 'Qualifying', '2023-10-20T23:00:00+00:00'),
            session(9884, 'Qualifying', '2025-10-18T23:00:00+00:00'),
            session(9608, 'Qualifying', '2024-10-19T23:00:00+00:00'),
        ]
        expect(keys(getOutlineCandidates(austin, Date.parse('2026-10-20T00:00:00Z')))).toEqual([9884, 9608, 9207])
    })

    it('ignores sessions that are not on the list, even when they are past', () => {
        const others = [
            session(1, 'Race', '2025-01-01T00:00:00+00:00'),
            session(2, 'Sprint', '2025-01-01T00:00:00+00:00'),
            session(4, 'Day 1', '2025-01-01T00:00:00+00:00'),
        ]
        expect(getOutlineCandidates(others, Date.parse('2026-01-01T00:00:00Z'))).toEqual([])
    })

    it('skips a cancelled session even though its date has passed (Sakhir 2026)', () => {
        const sakhir = [
            session(10010, 'Qualifying', '2025-04-12T17:00:00+00:00'),
            session(11257, 'Qualifying', '2026-04-11T17:00:00+00:00', { is_cancelled: true }),
        ]
        expect(keys(getOutlineCandidates(sakhir, Date.parse('2026-10-20T00:00:00Z')))).toEqual([10010])
    })

    it('returns at most three candidates', () => {
        expect(getOutlineCandidates(MADRING, Date.parse('2028-01-01T00:00:00Z'))).toHaveLength(3)
    })

    it('does not reorder the array it was given', () => {
        const input = [...MADRING]
        getOutlineCandidates(input, Date.parse('2028-01-01T00:00:00Z'))
        expect(keys(input)).toEqual(keys(MADRING))
    })
})

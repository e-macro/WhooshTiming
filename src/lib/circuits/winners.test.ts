import { beforeEach, describe, expect, it, vi } from "vitest"
import { ApiError, openf1 } from "../api/openf1"
import { makeDriver, makeSession, makeSessionResult } from "../replay/testFactories"
import type { Driver, Session, SessionResult } from "../types/openf1"
import { fetchRaceWinner, getPreviousRaces, fetchPreviousWinners } from "./winners"

// Only the network calls are replaced; ApiError stays the real class so `instanceof` matches.
// getPreviousRaces is pure and never touches these.
vi.mock("../api/openf1", async (importOriginal) => {
    const actual = await importOriginal<typeof import("../api/openf1")>()
    return {
        ...actual,
        openf1: { sessionsByCircuit: vi.fn(), sessionResult: vi.fn(), drivers: vi.fn() },
    }
})

const sessionsByCircuit = vi.mocked(openf1.sessionsByCircuit)
const sessionResult = vi.mocked(openf1.sessionResult)
const drivers = vi.mocked(openf1.drivers)

const session = (session_key: number, session_name: string, date_start: string, date_end: string, overrides: Partial<Session> = {}) =>
    makeSession({ session_key, session_name, date_start, date_end, year: Number(date_start.slice(0, 4)), ...overrides })

const keys = (sessions: Session[]) => sessions.map(s => s.session_key)

// Austin (circuit_key 9) as the API returns it, newest first so the input order is not the answer.
// Sprint weekends 2023–2025; the 2027 race is a placeholder the API already lists.
const AUSTIN = [
    session(92713285, 'Race', '2027-10-24T21:00:00+00:00', '2027-10-24T23:00:00+00:00'),
    session(11396, 'Race', '2026-10-25T20:00:00+00:00', '2026-10-25T22:00:00+00:00'),
    session(11389, 'Practice 1', '2026-10-23T17:30:00+00:00', '2026-10-23T18:30:00+00:00'),
    session(9888, 'Race', '2025-10-19T19:00:00+00:00', '2025-10-19T21:00:00+00:00'),
    session(9883, 'Sprint', '2025-10-18T17:00:00+00:00', '2025-10-18T17:30:00+00:00'),
    session(9878, 'Practice 1', '2025-10-17T17:30:00+00:00', '2025-10-17T18:30:00+00:00'),
    session(9617, 'Race', '2024-10-20T19:00:00+00:00', '2024-10-20T21:00:00+00:00', { meeting_key: 1247 }),
    session(9616, 'Sprint', '2024-10-19T18:00:00+00:00', '2024-10-19T19:00:00+00:00'),
    session(9213, 'Race', '2023-10-22T19:00:00+00:00', '2023-10-22T21:00:00+00:00', { meeting_key: 1222 }),
    session(9212, 'Sprint', '2023-10-21T22:00:00+00:00', '2023-10-21T23:00:00+00:00'),
    session(9206, 'Practice 1', '2023-10-20T17:30:00+00:00', '2023-10-20T18:30:00+00:00'),
]

// Captured before any test runs: if the function sorted its input in place, every earlier
// call would already have reordered AUSTIN, and comparing against AUSTIN itself would pass.
const AUSTIN_ORDER = keys(AUSTIN)

// Imola (circuit_key 6): the 2023 weekend was cancelled after the Emilia-Romagna floods.
const IMOLA = [
    session(9086, 'Race', '2023-05-21T13:00:00+00:00', '2023-05-21T15:00:00+00:00', { is_cancelled: true }),
    session(9515, 'Race', '2024-05-19T13:00:00+00:00', '2024-05-19T15:00:00+00:00'),
    session(9987, 'Race', '2025-05-18T13:00:00+00:00', '2025-05-18T15:00:00+00:00'),
]

// The page passes the meeting's date_start, i.e. the start of FP1
const AUSTIN_2025_START = Date.parse('2025-10-17T17:30:00Z')

describe('getPreviousRaces', () => {
    it('lists only races before this weekend, newest first', () => {
        expect(keys(getPreviousRaces(AUSTIN, AUSTIN_2025_START))).toEqual([9617, 9213])
    })

    it('never includes this weekend\'s own race — that would spoil the replay', () => {
        expect(keys(getPreviousRaces(AUSTIN, AUSTIN_2025_START))).not.toContain(9888)
    })

    it('ignores sprints', () => {
        // 2024 weekend: the only earlier sessions are the 2023 sprint weekend
        expect(keys(getPreviousRaces(AUSTIN, Date.parse('2024-10-18T17:30:00Z')))).toEqual([9213])
    })

    it('is empty for the first weekend OpenF1 has data for', () => {
        expect(getPreviousRaces(AUSTIN, Date.parse('2023-10-20T17:30:00Z'))).toEqual([])
    })

    it('skips cancelled races', () => {
        expect(keys(getPreviousRaces(IMOLA, Date.parse('2025-05-16T11:30:00Z')))).toEqual([9515])
    })

    it('keeps at most five, dropping the oldest', () => {
        const yearly = [2018, 2019, 2020, 2021, 2022, 2023, 2024].map(year =>
            session(year, 'Race', `${year}-06-01T13:00:00+00:00`, `${year}-06-01T15:00:00+00:00`))
        expect(keys(getPreviousRaces(yearly, Date.parse('2025-06-01T00:00:00Z')))).toEqual([2024, 2023, 2022, 2021, 2020])
    })

    it('does not reorder the caller\'s array', () => {
        getPreviousRaces(AUSTIN, AUSTIN_2025_START)
        expect(keys(AUSTIN)).toEqual(AUSTIN_ORDER)
    })
})

// Real Austin data: Leclerc won 2024 (9617), Verstappen 2023 (9213).
// Each race's grid is keyed by session, so a lookup in the wrong session finds nothing.
const RESULTS: Record<number, SessionResult[]> = {
    9617: [
        makeSessionResult({ session_key: 9617, driver_number: 55, position: null, dnf: true }),
        makeSessionResult({ session_key: 9617, driver_number: 4, position: 2 }),
        makeSessionResult({ session_key: 9617, driver_number: 16, position: 1 }),
    ],
    9213: [makeSessionResult({ session_key: 9213, driver_number: 1, position: 1 })],
}
const DRIVERS: Record<number, Driver[]> = {
    9617: [
        makeDriver({ session_key: 9617, driver_number: 4, full_name: 'Lando NORRIS', team_name: 'McLaren', team_colour: 'FF8000' }),
        makeDriver({ session_key: 9617, driver_number: 16, full_name: 'Charles LECLERC', team_name: 'Ferrari', team_colour: 'E80020' }),
    ],
    9213: [makeDriver({ session_key: 9213, driver_number: 1, full_name: 'Max VERSTAPPEN', team_name: 'Red Bull Racing', team_colour: '3671C6' })],
}

const race = (key: number) => AUSTIN.find(s => s.session_key === key)!
const notFound = () => new ApiError('OpenF1 session_result: 404', 404)

/** A promise the test resolves by hand — lets it look at what was requested while the call is in flight. */
function deferred<T>() {
    let resolve!: (value: T) => void
    const promise = new Promise<T>(r => { resolve = r })
    return { promise, resolve }
}

beforeEach(() => {
    vi.resetAllMocks()
    sessionsByCircuit.mockResolvedValue(AUSTIN)
    sessionResult.mockImplementation(async key => RESULTS[key] ?? [])
    drivers.mockImplementation(async key => DRIVERS[key] ?? [])
})

describe('fetchRaceWinner', () => {
    it('builds the view-model: year and link keys from the session, team colour with "#"', async () => {
        expect(await fetchRaceWinner(race(9617))).toEqual({
            year: 2024,
            driverName: 'Charles LECLERC',
            teamName: 'Ferrari',
            teamColor: '#E80020',
            sessionKey: 9617,
            meetingKey: 1247,
        })
    })

    it('picks P1 by position, not by row order', async () => {
        // The 9617 classification opens with a retired car (position null) and P2
        expect((await fetchRaceWinner(race(9617))).driverName).toBe('Charles LECLERC')
    })

    it('requests results and drivers at the same time', async () => {
        const results = deferred<SessionResult[]>()
        sessionResult.mockReturnValue(results.promise)
        const pending = fetchRaceWinner(race(9617))
        // Results are still in flight — a sequential version would not have asked for drivers yet
        expect(drivers).toHaveBeenCalledWith(9617)
        results.resolve(RESULTS[9617])
        await pending
    })

    it('fails with a clear message when there is no P1', async () => {
        sessionResult.mockResolvedValue([makeSessionResult({ position: null, dnf: true })])
        await expect(fetchRaceWinner(race(9617))).rejects.toThrow('P1')
    })

    it('fails with a clear message when P1 is missing from the driver list', async () => {
        drivers.mockResolvedValue([])
        await expect(fetchRaceWinner(race(9617))).rejects.toThrow('driver 16')
    })

    it('lets API errors through for the caller to decide', async () => {
        sessionResult.mockRejectedValue(notFound())
        await expect(fetchRaceWinner(race(9617))).rejects.toBeInstanceOf(ApiError)
    })
})

describe('fetchPreviousWinners', () => {
    it('returns earlier winners newest first, never this weekend\'s', async () => {
        const winners = await fetchPreviousWinners(9, AUSTIN_2025_START)
        expect(winners.map(w => [w.year, w.driverName])).toEqual([[2024, 'Charles LECLERC'], [2023, 'Max VERSTAPPEN']])
        expect(sessionResult).not.toHaveBeenCalledWith(9888)
    })

    it('keeps newest first even when the older race answers first', async () => {
        const newer = deferred<SessionResult[]>()
        sessionResult.mockImplementation(key => key === 9617 ? newer.promise : Promise.resolve(RESULTS[key]))
        const pending = fetchPreviousWinners(9, AUSTIN_2025_START)
        await vi.waitFor(() => expect(sessionResult).toHaveBeenCalledTimes(2))
        // Both races were requested before either finished: the loop does not wait race by race
        newer.resolve(RESULTS[9617])
        expect((await pending).map(w => w.year)).toEqual([2024, 2023])
    })

    it('drops a race whose data fails and keeps the rest', async () => {
        sessionResult.mockImplementation(async key => { if (key === 9617) throw notFound(); return RESULTS[key] })
        expect((await fetchPreviousWinners(9, AUSTIN_2025_START)).map(w => w.year)).toEqual([2023])
    })

    it('drops a race with no P1 instead of failing the list', async () => {
        sessionResult.mockImplementation(async key => key === 9617 ? [] : RESULTS[key])
        expect((await fetchPreviousWinners(9, AUSTIN_2025_START)).map(w => w.year)).toEqual([2023])
    })

    it('is empty when OpenF1 has no sessions for the circuit', async () => {
        sessionsByCircuit.mockRejectedValue(notFound())
        expect(await fetchPreviousWinners(153, AUSTIN_2025_START)).toEqual([])
    })

    it('is empty on the first weekend with data, without asking for any results', async () => {
        expect(await fetchPreviousWinners(9, Date.parse('2023-10-20T17:30:00Z'))).toEqual([])
        expect(sessionResult).not.toHaveBeenCalled()
    })

    it('does not hide errors that are not API answers', async () => {
        sessionsByCircuit.mockRejectedValue(new TypeError('fetch failed'))
        await expect(fetchPreviousWinners(9, AUSTIN_2025_START)).rejects.toThrow('fetch failed')
    })
})

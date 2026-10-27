import { beforeEach, describe, expect, it, vi } from "vitest"
import { ApiError, openf1 } from "../api/openf1"
import { makeLap, makeLocation, makeSession } from "../replay/testFactories"
import type { Lap, Location } from "../types/openf1"
import { outlineCascade } from "./loadOutline"

// Only the three network calls are replaced. Everything else in the module — ApiError above all —
// stays real: the cascade's `instanceof ApiError` must see the very same class the tests throw.
vi.mock("../api/openf1", async (importOriginal) => {
    const actual = await importOriginal<typeof import("../api/openf1")>()
    return {
        ...actual,
        openf1: { sessionsByCircuit: vi.fn(), laps: vi.fn(), location: vi.fn() },
    }
})

const sessionsByCircuit = vi.mocked(openf1.sessionsByCircuit)
const laps = vi.mocked(openf1.laps)
const location = vi.mocked(openf1.location)

const NOW = Date.parse('2026-10-20T00:00:00Z')
const NEWER = makeSession({ session_key: 2025, session_name: 'Qualifying', date_end: '2025-10-18T23:00:00+00:00' })
const OLDER = makeSession({ session_key: 2024, session_name: 'Qualifying', date_end: '2024-10-19T23:00:00+00:00' })

const notFound = () => new ApiError('OpenF1 laps: 404', 404)

const LAP_START_MS = Date.parse('2025-10-18T22:00:00Z')

// S1 31 s, S2 30 s → boundaries at 31 s and 61 s into the lap
const lap = (driver_number: number, lap_duration: number | null, sectors: Partial<Lap> = {}): Lap =>
    makeLap({
        driver_number, lap_duration, date_start: '2025-10-18T22:00:00+00:00',
        duration_sector_1: 31, duration_sector_2: 30, duration_sector_3: 33.2, ...sectors,
    })

// A lap of distinct points 20 s apart passes hasUsableOutline; a frozen feed (HU-2026) does not.
const track = (n: number): Location[] =>
    Array.from({ length: n }, (_, i) => makeLocation({
        x: i, y: i * 2, z: 7, driver_number: 44,
        date: new Date(LAP_START_MS + i * 20_000).toISOString(),
    }))
const frozen = (n: number): Location[] =>
    Array.from({ length: n }, () => makeLocation({ x: 5, y: 5 }))

describe('outlineCascade', () => {
    beforeEach(() => {
        vi.resetAllMocks()
        sessionsByCircuit.mockResolvedValue([OLDER, NEWER])
    })

    it("returns the fastest lap's points of the newest candidate, as plain {x, y}, with sector boundaries", async () => {
        // Slower laps get other sector times, so boundaries from the wrong lap would land elsewhere
        const slow = { duration_sector_1: 5, duration_sector_2: 5 }
        laps.mockResolvedValue([lap(1, 96.5, slow), lap(44, 94.2), lap(16, 95.0, slow), lap(4, null)])
        location.mockResolvedValue(track(5))

        expect(await outlineCascade(9, NOW)).toEqual({
            points: [{ x: 0, y: 0 }, { x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 6 }, { x: 4, y: 8 }],
            // Points at 0/20/40/60/80 s: 31 s is nearest to index 2, 61 s to index 3
            boundaries: [2, 3],
        })
        expect(laps).toHaveBeenCalledWith(2025)
        // Fastest driver, window from the lap start to start + duration
        expect(location).toHaveBeenCalledWith(2025, 44, '2025-10-18T22:00:00+00:00', '2025-10-18T22:01:34.200Z')
    })

    it('keeps the outline but drops the boundaries when the lap has no sector times', async () => {
        laps.mockResolvedValue([lap(44, 94.2, { duration_sector_2: null })])
        location.mockResolvedValue(track(5))

        const outline = await outlineCascade(9, NOW)
        expect(outline?.points).toHaveLength(5)
        expect(outline?.boundaries).toBeNull()
    })

    it('stops at the first candidate that works', async () => {
        laps.mockResolvedValue([lap(44, 94.2)])
        location.mockResolvedValue(track(3))

        await outlineCascade(9, NOW)
        expect(laps).toHaveBeenCalledTimes(1)
        expect(location).toHaveBeenCalledTimes(1)
    })

    it('moves on when the laps of a candidate are a 404', async () => {
        laps.mockImplementation(async key => {
            if (key === 2025) throw notFound()
            return [lap(44, 94.2)]
        })
        location.mockResolvedValue(track(3))

        expect((await outlineCascade(9, NOW))?.points).toHaveLength(3)
        expect(location).toHaveBeenCalledWith(2024, 44, expect.any(String), expect.any(String))
    })

    it('moves on when the location window is a 404 (Monaco 2026)', async () => {
        laps.mockResolvedValue([lap(44, 94.2)])
        location.mockImplementation(async key => {
            if (key === 2025) throw notFound()
            return track(3)
        })

        expect((await outlineCascade(9, NOW))?.points).toHaveLength(3)
        expect(laps).toHaveBeenCalledTimes(2)
    })

    it('treats any API failure as "this candidate is out", not only a 404', async () => {
        laps.mockImplementation(async key => {
            if (key === 2025) throw new ApiError('OpenF1 laps: 500', 500)
            return [lap(44, 94.2)]
        })
        location.mockResolvedValue(track(3))

        expect((await outlineCascade(9, NOW))?.points).toHaveLength(3)
    })

    it('moves on when the outline is unusable or there is no completed lap', async () => {
        laps.mockImplementation(async key => key === 2025 ? [lap(44, null)] : [lap(44, 94.2)])
        location.mockResolvedValue(track(3))
        expect((await outlineCascade(9, NOW))?.points).toHaveLength(3)
        expect(location).toHaveBeenCalledTimes(1)

        vi.resetAllMocks()
        sessionsByCircuit.mockResolvedValue([OLDER, NEWER])
        laps.mockResolvedValue([lap(44, 94.2)])
        location.mockImplementation(async key => key === 2025 ? frozen(10) : track(3))
        expect((await outlineCascade(9, NOW))?.points).toHaveLength(3)
    })

    it('returns null when every candidate fails', async () => {
        laps.mockRejectedValue(notFound())
        expect(await outlineCascade(9, NOW)).toBeNull()
    })

    it('returns null for a circuit with no sessions at all (404), without asking for laps', async () => {
        sessionsByCircuit.mockRejectedValue(new ApiError('OpenF1 sessions: 404', 404))
        expect(await outlineCascade(999999, NOW)).toBeNull()
        expect(laps).not.toHaveBeenCalled()
    })

    it('lets a real bug through instead of swallowing it', async () => {
        laps.mockRejectedValue(new TypeError('boom'))
        await expect(outlineCascade(9, NOW)).rejects.toThrow('boom')

        sessionsByCircuit.mockRejectedValue(new TypeError('bang'))
        await expect(outlineCascade(9, NOW)).rejects.toThrow('bang')
    })
})

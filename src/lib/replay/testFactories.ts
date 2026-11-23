import type { Lap, Location, Position, RaceControl, Session } from "../types/openf1";
import type { CompletedLap } from "./timeIndex";

export const START = Date.parse("2026-01-01T00:00:00+00:00");
export const atSec = (s: number) => new Date(START + s * 1000).toISOString();

export const makeCompletedLap = (overrides: Partial<CompletedLap> = {}): CompletedLap => ({
    session_key: 1,
    driver_number: 1,
    lap_number: 1,
    lap_duration: 90, // seconds; null for in/out laps
    duration_sector_1: 20,
    duration_sector_2: 35,
    duration_sector_3: 35,
    is_pit_out_lap: false,
    date_start: '2025-01-01T00:00:00+00:00',
    ...overrides
})

export const makeLocation = (overrides: Partial<Location> = {}): Location => ({
    session_key: 1,
    driver_number: 1,
    x: 0,
    y: 0,
    z: 0,
    date: '2026-01-01T00:00:00+00:00',
    ...overrides,
})

export const makePosition = (overrides: Partial<Position> = {}): Position => ({
    session_key: 1,
    driver_number: 1,
    position: 1,
    date: '2025-01-01T00:00:00+00:00',
    ...overrides
})

export const makeLap = (overrides: Partial<Lap> = {}): Lap => ({
    session_key: 1,
    driver_number: 1,
    lap_number: 1,
    lap_duration: 0,
    duration_sector_1: 0,
    duration_sector_2: 0,
    duration_sector_3: 0,
    is_pit_out_lap: false,
    date_start: '2025-01-01T00:00:00+00:00',
    ...overrides
})

export const makeMessage = (overrides: Partial<RaceControl> = {}): RaceControl => ({
    category: 'flag',
    date: '2026-01-01T00:00:00+00:00',
    driver_number: 1,
    flag: null,
    lap_number: 1,
    meeting_key: 1,
    message: 'DOUBLE YELLOW ON SECTOR 1',
    qualifying_phase: null,
    scope: null,
    sector: 1,
    session_key: 1,
    ...overrides
})

export const makeSession = (overrides: Partial<Session> = {}): Session => ({
    session_key: 1,
    meeting_key: 1,
    session_name: 'Test',          // "Race" | "Qualifying" | "Sprint" | ...
    session_type: 'Test',         // "Race" | "Qualifying" | "Practice"
    date_start: '2026-01-01T00:00:00+00:00',
    date_end: '2026-01-01T02:00:00+00:00',
    gmt_offset: '00:00:00',
    circuit_short_name: 'Test',
    country_name: 'Test',
    is_cancelled: false,
    year: 2026,
    ...overrides
})

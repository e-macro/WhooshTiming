import { describe, it, expect } from "vitest";
import type { Meeting, Session } from "../types/openf1";
import { buildMeetingList, findLastPastSession, toMeetingListItem, toSessionListItem } from "./race";

const makeMeeting = (overrides: Partial<Meeting> = {}): Meeting => ({
    meeting_key: 1,
    meeting_name: 'Test GP',
    meeting_official_name: 'Test Grand Prix',
    circuit_key: 1,
    circuit_short_name: "Test",
    country_name: 'Test',
    country_code: 'Test',
    location: 'Test',
    year: 2026,
    is_cancelled: false,
    date_start: '2026-01-01T00:00:00+00:00',
    ...overrides
})

const makeSession = (overrides: Partial<Session> = {}): Session => ({
    session_key: 1,
    meeting_key: 1,
    session_name: 'Test',          // "Race" | "Qualifying" | "Sprint" | ...
    session_type: 'Test',         // "Race" | "Qualifying" | "Practice"
    date_start: '2026-01-01T00:00:00+00:00',
    date_end: '2026-01-01T02:00:00+00:00',
    circuit_short_name: 'Test',
    country_name: 'Test',
    year: 2026,
    ...overrides
})

const NOW = Date.parse("2026-07-01T00:00:00+00:00");
const PAST_DATE = "2026-06-01T00:00:00+00:00";    // до NOW
const FUTURE_DATE = "2026-08-01T00:00:00+00:00";  // після NOW


describe('toMeetingListItem', () => {
    it('marks meeting as past when its date is before now', () => {
        const item = toMeetingListItem(makeMeeting({date_start: PAST_DATE}), NOW);
        expect(item.status).toBe('past')
    })
    it('marks meeting as upcoming when its date is after NOW', () => {
        const item = toMeetingListItem(makeMeeting({date_start: FUTURE_DATE}), NOW);
        expect(item.status).toBe('upcoming')
    })
    it('marks meeting as cancelled with date is after NOW', () => {
        const item = toMeetingListItem(makeMeeting({ is_cancelled: true }), NOW);
        expect(item.status).toBe('cancelled')
    })
})

describe('toSessionListItem', () => {
    it('marks session as past when its date is before now', () => {
        const item = toSessionListItem('1', makeSession({date_start: PAST_DATE}),NOW);
        expect(item.status).toBe('past')
    })
    it('marks session as upcoming when its date is after NOW', () => {
        const item = toSessionListItem('1', makeSession({date_start: FUTURE_DATE}), NOW);
        expect(item.status).toBe('upcoming')
    })
    it('marks session as cancelled with date is after NOW', () => {
        const item = toSessionListItem('1', makeSession({ is_cancelled: true }), NOW);
        expect(item.status).toBe('cancelled')
    })
})

describe('findLastPastSession', () => {
    it('returns last race by date', () => {
        const sessions = [
            makeSession({session_key: 4}),
            makeSession({date_start: '2025-12-01T00:00:00+00:00', session_key: 3}),
            makeSession({date_start: '2025-11-01T00:00:00+00:00', session_key: 2}),
            makeSession({date_start: '2025-10-01T00:00:00+00:00', session_key: 1}),
        ]
        expect(findLastPastSession(sessions, NOW)?.session_key).toBe(4)
    })
    it('returns null for empty array', () => {
        expect(findLastPastSession([], NOW)).toBe(null)
    })
})

describe('buildMeetingList', () => {
    it('while meeting in middle is cancelled, its round = null, next race round is after previous non-cancelled race', () => {
        const meetings = [
            makeMeeting(),
            makeMeeting({meeting_key: 2}),
            makeMeeting({meeting_key: 3, is_cancelled: true}),
            makeMeeting({meeting_key: 4}),
            makeMeeting({meeting_key: 5}),
        ]
        const res = buildMeetingList(meetings, NOW)
        expect(res.map(r => r.round)).toEqual([1, 2, null, 3, 4])
    })
    it('first meeting is cancelled, second race has round = 1', () => {
        const meetings = [
            makeMeeting({is_cancelled: true}),
            makeMeeting({meeting_key: 2}),
            makeMeeting({meeting_key: 3}),
            makeMeeting({meeting_key: 4}),
            makeMeeting({meeting_key: 5}),
        ]
        const res = buildMeetingList(meetings, NOW)
        expect(res.map(r => r.round)).toEqual([null, 1, 2, 3, 4])
    })
    it('returns sorted by date meeting list', () => {
        const meetings = [
            makeMeeting(),
            makeMeeting({meeting_key: 2, date_start: '2025-12-01T00:00:00+00:00'}),
            makeMeeting({meeting_key: 3, date_start: '2026-02-01T00:00:00+00:00'}),
            makeMeeting({meeting_key: 4, date_start: '2026-04-01T00:00:00+00:00'}),
            makeMeeting({meeting_key: 5, date_start: '2026-03-01T00:00:00+00:00'}),
        ]
        const res = buildMeetingList(meetings, NOW)
        expect(res.map(r => r.dateStart)).toEqual([
            '2025-12-01',
            '2026-01-01',
            '2026-02-01',
            '2026-03-01',
            '2026-04-01'
        ])
    })
    it('ignores pre-season testing meetings', () => {
        const meetings = [
            makeMeeting({meeting_name: 'Pre-Season Testing'}),
            makeMeeting({meeting_key: 2, date_start: '2025-12-01T00:00:00+00:00'}),
            makeMeeting({meeting_key: 3, date_start: '2026-02-01T00:00:00+00:00'}),
            makeMeeting({meeting_name: 'Pre-Season Testing', meeting_key: 4, date_start: '2026-04-01T00:00:00+00:00'}),
            makeMeeting({meeting_key: 5, date_start: '2026-03-01T00:00:00+00:00'}),
        ]
        const res = buildMeetingList(meetings, NOW)
        expect(res.map(r => r.dateStart)).toEqual([
            '2025-12-01',
            '2026-02-01',
            '2026-03-01'
        ])
    })
})
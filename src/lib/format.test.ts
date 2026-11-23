import { describe, expect, it } from "vitest";
import { formatCountdownTime, formatGap, formatKilometers, formatLapTime, formatMeetingSlot, formatQPTime, formatSectorTime, formatTime } from "./format";

describe('formatTime', () => {
    it('formats milliseconds into H:MM:SS format', () => {
        expect(formatTime(0)).toEqual('0:00:00')
        expect(formatTime(61000)).toEqual('0:01:01')
        expect(formatTime(5400000)).toEqual('1:30:00')
    })
})

describe('formatLapTime', () => {
    it('formats lap time (in seconds) into M:SS:MSMSMS format', () => {
        expect(formatLapTime(86.734)).toEqual('1:26.734')
        expect(formatLapTime(59.05)).toEqual('0:59.050')
        expect(formatLapTime(90.007)).toEqual('1:30.007')
    })
})

describe('formatGap', () => {
    it('formats time gap in seconds into +seconds', () => {
        expect(formatGap(1.2, 'no gap')).toEqual('+1.200')
    })
    it('formats time gap in laps into +N LAP', () => {
        expect(formatGap('+1 LAP', 'no gap')).toEqual('+1 LAP')
    })
    it('returns fallback text on null gap', () => {
        expect(formatGap(null, 'no gap')).toEqual('no gap')
    })
})

describe('formatSectorTime', () => {
    it('gives "-" for null sector time', () => {
        expect(formatSectorTime(null)).toBe('-')
    })
    it('returns sector times only in seconds if duration is faster than 60000 milliseconds', () => {
        expect(formatSectorTime(59.999)).toBe('59.999')
        expect(formatSectorTime(30)).toBe('30.000')
        expect(formatSectorTime(29.5)).toBe('29.500')
    })
    it('at exactly duration at 60000 milliseconds it formats as 1:00.000', () => {
        expect(formatSectorTime(60)).toBe('1:00.000')
    })
    it('gives M:SS.MS time if duration >> 60 seconds', () => {
        expect(formatSectorTime(92.1)).toBe('1:32.100')
    })
    it('rounds times if its miliseconds order is > 3 (like 59.9996)', () => {
        expect(formatSectorTime(59.9996)).toBe('1:00.000')
        expect(formatSectorTime(29.9996)).toBe('30.000')
    })
})

describe('formatQPTime', () => {
    it('formats milliseconds into M:SS', () => {
        expect(formatQPTime(0)).toEqual('0:00')
        expect(formatQPTime(61_000)).toEqual('1:01')
    })
    it('keeps a full practice hour as 60:00 instead of wrapping to 0:00', () => {
        expect(formatQPTime(60 * 60_000)).toEqual('60:00')
    })
})

describe('formatMeetingSlot', () => {
    it('shows the dates of the track, not UTC — Las Vegas 2025 is 20–22, not 21–23', () => {
        // First practice Thu 16:30 local, race Sat 22:00 local
        expect(formatMeetingSlot('2025-11-21T00:30:00+00:00', '2025-11-23T06:00:00+00:00', '-08:00:00'))
            .toEqual('20–22 листопада 2025')
    })

    it('handles offsets without a sign (the API sends "11:00:00", not "+11:00:00")', () => {
        // Melbourne 2025
        expect(formatMeetingSlot('2025-03-14T01:30:00+00:00', '2025-03-16T06:00:00+00:00', '11:00:00'))
            .toEqual('14–16 березня 2025')
    })

    it('moves to the next day when a positive offset crosses midnight', () => {
        // 20:00 UTC + 11 h = 07:00 next morning
        expect(formatMeetingSlot('2025-03-13T20:00:00+00:00', '2025-03-15T20:00:00+00:00', '11:00:00'))
            .toEqual('14–16 березня 2025')
    })

    it('writes both months, spaced en dash, when the weekend spans two months', () => {
        expect(formatMeetingSlot('2025-05-30T11:30:00+00:00', '2025-06-01T13:00:00+00:00', '02:00:00'))
            .toEqual('30 травня – 1 червня 2025')
    })

    it('applies the sign to minutes too, not only to hours', () => {
        // End: 05:00 UTC − 5:30 = 23:30 on 31 May. Signing only the hours gives −4:30 → 00:30 on 1 June.
        expect(formatMeetingSlot('2025-05-30T03:00:00+00:00', '2025-06-01T05:00:00+00:00', '-05:30:00'))
            .toEqual('29–31 травня 2025')
    })

    it('treats "-00:30:00" as negative, even though its hours are -0', () => {
        // 00:15 UTC − 0:30 = 23:45 the day before
        expect(formatMeetingSlot('2025-05-30T00:15:00+00:00', '2025-05-31T12:00:00+00:00', '-00:30:00'))
            .toEqual('29–31 травня 2025')
    })

    it('does not depend on the timezone of the machine it runs on', () => {
        const original = process.env.TZ
        try {
            for (const tz of ['UTC', 'Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
                process.env.TZ = tz
                expect(formatMeetingSlot('2025-11-21T00:30:00+00:00', '2025-11-23T06:00:00+00:00', '-08:00:00'))
                    .toEqual('20–22 листопада 2025')
            }
        } finally {
            process.env.TZ = original
        }
    })

    it('returns an empty string instead of throwing on broken input', () => {
        expect(formatMeetingSlot('nope', '2025-06-01T13:00:00+00:00', '02:00:00')).toEqual('')
        expect(formatMeetingSlot('2025-05-30T11:30:00+00:00', 'nope', '02:00:00')).toEqual('')
        expect(formatMeetingSlot('2025-05-30T11:30:00+00:00', '2025-06-01T13:00:00+00:00', 'xx')).toEqual('')
    })
})


describe('formatCountdownTime', () => {
    const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR

    it('shows only MM:SS under an hour', () => {
        expect(formatCountdownTime(59 * SEC)).toEqual('00:59')
        expect(formatCountdownTime(59 * MIN + 59 * SEC)).toEqual('59:59')
    })

    it('adds hours, unpadded, under a day', () => {
        expect(formatCountdownTime(HOUR)).toEqual('1:00:00')
        expect(formatCountdownTime(23 * HOUR + 59 * MIN + 59 * SEC)).toEqual('23:59:59')
    })

    it('keeps the days when the hours are zero (Las Vegas: 3 days and half an hour out)', () => {
        expect(formatCountdownTime(3 * DAY + 30 * MIN)).toEqual('3 д 00:30:00')
    })

    it('pads the hours once days lead, but not the days themselves', () => {
        expect(formatCountdownTime(DAY + 5 * HOUR + 7 * MIN + 9 * SEC)).toEqual('1 д 05:07:09')
        expect(formatCountdownTime(10 * DAY)).toEqual('10 д 00:00:00')
    })

    it('rounds down to the whole second', () => {
        // The component switches to its fallback at <= 0, so the last visible tick is 00:00
        expect(formatCountdownTime(999)).toEqual('00:00')
        expect(formatCountdownTime(DAY - 1)).toEqual('23:59:59')
    })
})

describe('formatKilometers', () => {
    it('converts metres to kilometres with a Ukrainian decimal comma', () => {
        expect(formatKilometers(5513)).toEqual('5,513 км') // Austin
        expect(formatKilometers(7004)).toEqual('7,004 км') // Spa: zero inside the fraction
    })

    it('always shows exactly three decimals, keeping trailing zeros', () => {
        // Significant-digit options drop these to "5,41" / "5" — lengths would not line up
        expect(formatKilometers(5410)).toEqual('5,410 км')
        expect(formatKilometers(5000)).toEqual('5,000 км')
    })

    it('keeps metre precision above 10 km', () => {
        // A 4-significant-digit cap would round this to "12,35"
        expect(formatKilometers(12345)).toEqual('12,345 км')
    })
})

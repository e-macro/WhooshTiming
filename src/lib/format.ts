export const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds%3600)/60)
    const seconds = totalSeconds%60
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

export const formatQPTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor((totalSeconds)/60)
    const seconds = totalSeconds%60
    return `${String(minutes)}:${String(seconds).padStart(2, "0")}`
}

export const formatGap = (value: number | string | null, nullText: string): string => {
    if (value === null) return nullText;
    if (typeof value === 'number') return `+${value.toFixed(3)}`
    return value
}

export function formatLapTime(seconds: number): string {
    const totalMs = Math.round(seconds * 1000);
    const minutes = Math.floor(totalMs / 60000)
    const secs = Math.floor(totalMs % 60000 / 1000)
    const ms = Math.floor(totalMs % 1000)
    return `${minutes}:${String(secs).padStart(2, "0")}.${String(ms).padStart(3, "0")}`
}

export function formatSectorTime(seconds: number | null): string {
    if(seconds === null) {
        return '-'
    }
    const totalMs = Math.round(seconds * 1000);
    if(totalMs < 60000) {
        return `${String(Math.floor(totalMs / 1000))}.${String(Math.floor(totalMs % 1000)).padStart(3, '0')}`
    } 
    return formatLapTime(seconds)
}

const WEEKDAYS_UK = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'] as const
const DAY_MONTH_UK = new Intl.DateTimeFormat('uk', { day: 'numeric', month: 'long', timeZone: 'UTC'}) 
const KILOMETER_UK = new Intl.NumberFormat('uk', { style: 'unit', unit: 'kilometer', minimumFractionDigits: 3, maximumFractionDigits: 3})
const pad = (n: number) => String(n).padStart(2, '0')
/**
 * Session slot for the card: "пт, 01.08 · 13:30".
 * Rendered in UTC on purpose — the value is formatted on the server, and a
 * machine-local timezone would make the output depend on where it runs.
 */
export function formatSessionSlot(iso: string, gmtOffset: string): string {
    const offset = parseGMTOffsetMS(gmtOffset)
    const d = new Date(new Date(iso).getTime() + offset)
    if (Number.isNaN(d.getTime())) return ''
    const day = `${WEEKDAYS_UK[d.getUTCDay()]}, ${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}`
    return `${day} · ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

function parseGMTOffsetMS(gmtOffset: string): number { 
    let offset = gmtOffset
    let sign = 1
    if(gmtOffset.startsWith('-')) {
        offset = gmtOffset.slice(1)
        sign = -1
    }
    const [hours, minutes, seconds] = offset.split(':').map(n => Number(n))
    return sign * (hours * 3600 +minutes* 60 +seconds) * 1000 
}

export function formatMeetingSlot(startIso: string, endIso: string, gmtOffset: string): string {
    const offset = parseGMTOffsetMS(gmtOffset)
    const start = new Date(new Date(startIso).getTime() + offset)
    const end = new Date(new Date(endIso).getTime() + offset)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return ''
    const startMonth = start.getUTCMonth()
    const endMonth = end.getUTCMonth()
    const startDate = DAY_MONTH_UK.format(start)
    const endDate = DAY_MONTH_UK.format(end)
    const endYear = end.getUTCFullYear()
    if (startMonth === endMonth) {
        return `${start.getUTCDate()}–${endDate} ${endYear}`
    }
    // at this moment there was no F1 races held on New Year
    // so no point to include both years - previous and current
    return `${startDate} – ${endDate} ${endYear}` 

}

export function formatCountdownTime(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const days = Math.floor(totalSeconds / 86400)
    const hours = Math.floor((totalSeconds%86400)/ 3600 )
    const minutes = Math.floor((totalSeconds%3600)/60)
    const seconds = totalSeconds%60
    if (days <= 0 && hours <= 0) {
        return `${pad(minutes)}:${pad(seconds)}`
    } else if(days <= 0) {
        return `${hours}:${pad(minutes)}:${pad(seconds)}`
    }
    return `${days} д ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
}

export function formatKilometers(m: number): string {
    return KILOMETER_UK.format(m/1000)
}

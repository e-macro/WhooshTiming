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

/**
 * Session slot for the card: "пт, 01.08 · 13:30".
 * Rendered in UTC on purpose — the value is formatted on the server, and a
 * machine-local timezone would make the output depend on where it runs.
 */
export function formatSessionSlot(iso: string): string {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    const pad = (n: number) => String(n).padStart(2, '0')
    const day = `${WEEKDAYS_UK[d.getUTCDay()]}, ${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}`
    return `${day} · ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

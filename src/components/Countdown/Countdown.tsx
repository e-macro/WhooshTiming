'use client'

import { formatCountdownTime } from "@/lib/format"
import { useSyncExternalStore } from "react"

type Props = {
    start: string
    fallback: string
}

function subscribe(callback: () => void) {
    const intId = setInterval(callback, 1000)
    return () => clearInterval(intId)
}

function getSnapshot() {
    return Math.floor(Date.now()/1000)
}

function getServerSnapshot() {
    return null
}

/* Renders bare text: the frame around it belongs to whoever hosts the countdown.
   `fallback` fills the same slot before hydration and once the start has passed,
   so the host never shows an empty box. */
export default function Countdown({start, fallback}: Props) {
    const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
    if (snapshot === null) {
        return <>{fallback}</>
    }
    const timeLeft = new Date(start).getTime() - snapshot*1000
    if (timeLeft <= 0) {
        return <>{fallback}</>
    }
    return <span className="tnum" aria-label={`До старту ${formatCountdownTime(timeLeft)}`}>через {formatCountdownTime(timeLeft)}</span>
}
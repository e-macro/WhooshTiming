import { formatQPTime } from "@/lib/format"
import { PRACTICE_MS, practiceDurationMs } from "@/lib/replay/practice"
import { type RunningPeriod } from "@/lib/replay/qualifying"
import { useReplayStore } from "@/store/replayStore"

type Props = {
    periods: RunningPeriod[],
}

export default function PracticeLabel({periods}: Props) {
    const cursor = useReplayStore(s => s.cursor)
    const timeLeft = practiceDurationMs(periods, cursor)
    return (
        <span className={`tnum`}>{formatQPTime(timeLeft ?? PRACTICE_MS)}</span>
    )
}
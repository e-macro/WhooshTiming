'use client'
import { searchLatest, type TimePoint } from "@/lib/replay/timeIndex"
import { qualifyingDurationMs, type RunningPeriod, type SegmentMilestone } from "@/lib/replay/qualifying"
import { useReplayStore } from "@/store/replayStore"
import styles from './SegmentLabel.module.css'
import { formatQPTime } from "@/lib/format"

type Props = {
    segments: SegmentMilestone[]
    sessionName: string //we are sure DB gives correct namings for sessiontypes
    periods: RunningPeriod[],
    segmentFinishes: TimePoint[]
}

export default function SegmentLabel({segments, sessionName, periods, segmentFinishes}: Props) {
    const cursor = useReplayStore(s => s.cursor)
    const segment = searchLatest(segments, cursor)
    // Rendered for every non-race session, so practice lands here too: nothing to
    // show rather than a developer message in the UI.
    if(sessionName !== 'Qualifying' && sessionName !== 'Sprint Qualifying') {
        return null
    }
    if(segment === null) {
        return <span className={`${styles.segment}`}>Сесія незабаром почнеться</span>
    }
    const segmentNumber = segment.segment
    const timeLeft = qualifyingDurationMs(periods, sessionName, segment, segmentFinishes, cursor)
    return (
        <span className={`${styles.segment} tnum`}>{sessionName !== 'Sprint Qualifying' ? `Q${segmentNumber}` : `SQ${segmentNumber}`} · {formatQPTime(timeLeft)}</span>
    )
}
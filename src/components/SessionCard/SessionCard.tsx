import type { SessionListItem } from "@/lib/models/race";
import styles from './SessionCard.module.css'
import Link from "next/link";
import { formatSessionSlot } from "@/lib/format";

type Props = SessionListItem & {
    isNext?: boolean
}

export default function SessionCard({sessionKey, sessionName, meetingKey, dateStart, gmtOffset, isNext, status}: Props) {
    const badge =
    status === "cancelled" ? "Скасовано"
    : status === "upcoming" && isNext ? "Незабаром"
    : null;

    const content = (
        <>
            {badge && <span className={styles.badge}>{badge}</span>}
            <h2 className={styles.name}>{sessionName}</h2>
            <time className={`${styles.date} tnum`} dateTime={dateStart}>
                {formatSessionSlot(dateStart, gmtOffset)}
            </time>
        </>
    )
    
    if (status === "past") {
    return (
        <Link href={`/events/${meetingKey}/${sessionKey}`} className={`card ${styles.card}`}>
            {content}
        </Link>
    );
    }

    return (
        <div className={`card ${styles.card}`} data-status={status}>
        {content}
        </div>
    );
}
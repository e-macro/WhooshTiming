import type { CSSProperties } from "react"
import { fetchPreviousWinners } from "@/lib/circuits/winners"
import Placeholder from "../Placeholder/Placeholder"
import styles from "./CircuitWinners.module.css"
import Link from "next/link"

type Props = {
    circuitKey: number,
    meetingStartMs: number
}

/* One row per earlier race: team-colour stripe, year, driver, team.
   The colour travels as --team-color so the CSS owns how it is used. */
export default async function CircuitWinners({ circuitKey, meetingStartMs }: Props) {
    const raceWinners = await fetchPreviousWinners(circuitKey, meetingStartMs)
    if (raceWinners.length === 0) {
        return <Placeholder text="Попередніх переможців поки немає: дані OpenF1 починаються з 2023 року" />
    }
    return (
        <ol className={`card ${styles.list}`}>
            {raceWinners.map(w => (
                <li
                    key={w.sessionKey}
                    className={styles.item}
                >
                    <Link 
                    href={`/events/${w.meetingKey}/${w.sessionKey}`}
                    className={styles.row}
                    style={{ "--team-color": w.teamColor } as CSSProperties}>
                        <span className={`${styles.year} tnum`}>{w.year}</span>
                        <span className={styles.driver}>{w.driverName}</span>
                        <span className={styles.team}>{w.teamName}</span>
                    </Link>
                </li>
            ))}
        </ol>
    )
}

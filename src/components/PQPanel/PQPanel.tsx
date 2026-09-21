'use client'

import { formatLapTime, formatSectorTime } from "@/lib/format"
import { searchLatest, type SectorData } from "@/lib/replay/timeIndex"
import type { Driver } from "@/lib/types/openf1"
import { useReplayStore } from "@/store/replayStore"
import styles from "./PQPanel.module.css"

type Props = {
    sectors: SectorData[],
    drivers: Driver[]
}

export default function PQPanel({sectors, drivers}: Props) {
    const cursor = useReplayStore(s => s.cursor)
    // Cursor-aware, like FastestLap: showing the final records from the start
    // would spoil the session.
    const sectorTimes = [0, 1, 2].map(idx => searchLatest(sectors[idx].best, cursor))
    // Only meaningful once every sector has a record — a sum with a missing
    // part would look like a real lap without being one.
    let theoretical = '-'
    if (sectorTimes.every(s => s !== null)) {
        theoretical = formatLapTime(sectorTimes.reduce((acc, s) => acc + s.best, 0))
    }

    return (
        <section className={`card ${styles.wrap}`} aria-label="Найкращі сектори">
            <span className={styles.heading}>Найкращі сектори</span>

            <div className={styles.rows}>
                {sectorTimes.map((sector, idx) => {
                    const driver = sector
                        ? drivers.find(d => d.driver_number === sector.driverNumber)
                        : undefined
                    return (
                        <div key={idx} className={styles.row}>
                            <span className={styles.label}>S{idx + 1}</span>
                            {sector ? (
                                <>
                                    <i
                                        className={styles.teamBar}
                                        style={{ background: driver ? `#${driver.team_colour}` : "var(--text-faint)" }}
                                    />
                                    <span className={styles.driver}>
                                        <b className={styles.acronym}>{driver?.name_acronym ?? "—"}</b>
                                        <span className={`${styles.num} tnum`}>{sector.driverNumber}</span>
                                    </span>
                                    <span className={`${styles.time} tnum`}>{formatSectorTime(sector.best)}</span>
                                </>
                            ) : (
                                <span className={styles.empty}>Ще не встановлено</span>
                            )}
                        </div>
                    )
                })}
            </div>

            <div className={styles.theoretical}>
                <span className={styles.theoreticalLabel}>Теоретичне коло</span>
                <span className={`${styles.theoreticalTime} tnum`}>{theoretical}</span>
            </div>
        </section>
    )
}

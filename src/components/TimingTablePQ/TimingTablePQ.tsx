import { formatGap, formatLapTime, formatSectorTime } from "@/lib/format";
import { useSessionIndexes } from "@/lib/hooks/useSessionIndexes";
import { driverStatus, latestAt, searchLatest, type BestPoint, type DriverStatus, type SectorData, type SectorPoint } from "@/lib/replay/timeIndex";
import type { Driver } from "@/lib/types/openf1";
import { useReplayStore } from "@/store/replayStore";
import styles from './TimingTablePQ.module.css'

type TimingRow = {
    driverNumber: number;
    acronym: string;
    teamColor: string; // hex from /v1/drivers team_colour
    s1: {durationS: number, state: 'session' | 'pb' | 'normal' | null, stale: boolean} | null,
    s2: {durationS: number, state: 'session' | 'pb' | 'normal' | null, stale: boolean} | null,
    s3: {durationS: number, state: 'session' | 'pb' | 'normal' | null, stale: boolean} | null
    lastLap: string;
    best: {durationS: number, setAtMs: number} | null
    inSegment: boolean,
    status: DriverStatus
}

type Props = {
    drivers: Driver[],
    lapIndex: ReturnType<typeof useSessionIndexes>['lapIndex'],
    sectors: SectorData[]
    timedLapIndex: ReturnType<typeof useSessionIndexes>['timedLapIndex'],
    pbIndex: ReturnType<typeof useSessionIndexes>['pbIndex'],
    sessionBest: ReturnType<typeof useSessionIndexes>['sessionBest'],
    segments: ReturnType<typeof useSessionIndexes>['segmentMilestones']
}

function sectorState(point: SectorPoint | null, best: BestPoint[], cursorMs: number): 'session' | 'pb' | 'normal' | null {
    const rec = searchLatest(best, cursorMs)
    if(point === null || rec === null) {
        return null
    }
    if(point.duration <= rec.best) {
        return 'session'
    } else if (point.isPb) {
        return 'pb'
    } return 'normal'
}

export default function TimingTablePQ({drivers, lapIndex, sectors, timedLapIndex, pbIndex, sessionBest, segments} : Props) {
    const cursor = useReplayStore(s => s.cursor)
    const rec = searchLatest(sessionBest, cursor)
    const segmentStart = searchLatest(segments, cursor)
    const rows: TimingRow[] = []
    for (const driver of drivers) {
        const lap = latestAt(timedLapIndex, driver.driver_number, cursor)
        const bestLap = latestAt(pbIndex, driver.driver_number, cursor)
        const laps = lapIndex.get(driver.driver_number) ?? []
        const sectorPoints: (SectorPoint | null)[] = [
            latestAt(sectors[0].index, driver.driver_number, cursor),
            latestAt(sectors[1].index, driver.driver_number, cursor),
            latestAt(sectors[2].index, driver.driver_number, cursor)
        ]
        const newestLap = Math.max(...sectorPoints.flatMap(p => p?.lapNumber ?? []))
        rows.push({
            driverNumber: driver.driver_number, 
            acronym: driver.name_acronym, 
            teamColor: `#${driver.team_colour}`,
            s1: sectorPoints[0] ? {durationS: sectorPoints[0].duration, state: sectorState(sectorPoints[0], sectors[0].best, cursor), stale: sectorPoints[0].lapNumber !== newestLap} : null,
            s2: sectorPoints[1] ? {durationS: sectorPoints[1].duration, state: sectorState(sectorPoints[1], sectors[1].best, cursor), stale: sectorPoints[1].lapNumber !== newestLap} : null,
            s3: sectorPoints[2] ? {durationS: sectorPoints[2].duration, state: sectorState(sectorPoints[2], sectors[2].best, cursor), stale: sectorPoints[2].lapNumber !== newestLap} : null,
            lastLap: lap ? formatLapTime(lap.duration) : '-',
            best: bestLap ? { durationS: bestLap.duration, setAtMs: bestLap.t} : null,
            inSegment: bestLap ? bestLap.t >= (segmentStart?.t ?? 0) : false,
            status: driverStatus(laps, cursor, (rec?.best ?? null))
        })
    }
    rows.sort((a, b) => {
        if(a.best === null && b.best === null) {
            return a.driverNumber - b.driverNumber
        } else if (a.best === null) {
            return 1
        } else if (b.best === null) {
            return -1
        } else if (a.inSegment !== b.inSegment) {
            return a.inSegment ? -1 : 1
        }
        return a.best.durationS - b.best.durationS || a.best.setAtMs - b.best.setAtMs
    })
    const leaderBest = rows[0]?.best?.durationS ?? null
    return (
        <section className={`card ${styles.wrap}`} aria-label="Live timing">
        <div className={`${styles.row} ${styles.head}`}>
            <span>POS</span>
            <span>DRIVER</span>
            <span className={styles.right}>STATUS</span>
            <span className={`${styles.right} ${styles.sectorFirst}`}>S1</span>
            <span className={styles.right}>S2</span>
            <span className={styles.right}>S3</span>
            <span className={styles.right}>LAST LAP</span>
            <span className={styles.right}>GAP</span>
            <span className={styles.right}>BEST LAP</span>
        </div>

        {rows.map((row, idx) => (
            <div key={row.driverNumber} className={styles.row} data-in-segment={row.inSegment}>
            <span className={`${styles.pos} tnum`}>{idx+1}</span>
            <span className={styles.driver}>
                <i className={styles.teamBar} style={{ background: row.teamColor }} />
                <b className={styles.acronym}>{row.acronym}</b>
                <span className={`${styles.num} tnum`}>{row.driverNumber}</span>
            </span>
            <span className={`${styles.right} ${styles.status}`} data-status={row.status}>{row.status}</span>
            <span className={`${styles.right} ${styles.sector} ${styles.sectorFirst} tnum`} data-state={row.s1?.state} data-stale={row.s1?.stale}>{formatSectorTime(row.s1?.durationS ?? null)}</span>
            <span className={`${styles.right} ${styles.sector} tnum`} data-state={row.s2?.state} data-stale={row.s2?.stale}>{formatSectorTime(row.s2?.durationS ?? null)}</span>
            <span className={`${styles.right} ${styles.sector} tnum`} data-state={row.s3?.state} data-stale={row.s3?.stale}>{formatSectorTime(row.s3?.durationS ?? null)}</span>
            <span className={`${styles.right} ${styles.lastLap} tnum`}>{row.lastLap}</span>
            <span className={`${styles.right} ${styles.gap} tnum`}>{row.best === null ? '-'
                : idx === 0 ? formatLapTime(row.best.durationS)
                : leaderBest === null ? '-'
                : formatGap((row.best.durationS) - leaderBest, '-')}
            </span>
            {row.best
                ? <span className={`${styles.right} ${styles.bestLap} tnum`}>{formatLapTime(row.best.durationS)}</span>
                : <span className={`${styles.right} ${styles.noTime}`}>NO TIME</span>}
            </div>
        ))}
        </section>
    );
}


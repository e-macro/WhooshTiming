import { formatLapTime, formatSectorTime } from "@/lib/format";
import { useSessionIndexes } from "@/lib/hooks/useSessionIndexes";
import { driverStatus, latestAt, searchLatest, type BestPoint, type DriverStatus, type SectorPoint } from "@/lib/replay/timeIndex";
import type { Driver } from "@/lib/types/openf1";
import { useReplayStore } from "@/store/replayStore";
import styles from './TimingTableTemp.module.css'

type TimingRow = {
    driverNumber: number;
    acronym: string;
    teamColor: string; // hex from /v1/drivers team_colour
    s1: {durationS: number, state: 'session' | 'pb' | 'normal' | null} | null,
    s2: {durationS: number, state: 'session' | 'pb' | 'normal' | null} | null,
    s3: {durationS: number, state: 'session' | 'pb' | 'normal' | null} | null
    lastLap: string;
    best: {durationS: number, setAtMs: number} | null
    status: DriverStatus
}

type SectorData = { index: Map<number, SectorPoint[]>, best: BestPoint[] }

type Props = {
    drivers: Driver[],
    lapIndex: ReturnType<typeof useSessionIndexes>['lapIndex'],
    sectors: SectorData[]
    timedLapIndex: ReturnType<typeof useSessionIndexes>['timedLapIndex'],
    pbIndex: ReturnType<typeof useSessionIndexes>['pbIndex'],
    sessionBest: ReturnType<typeof useSessionIndexes>['sessionBest']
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

export default function TimingTableTemp({drivers, lapIndex, sectors, timedLapIndex, pbIndex, sessionBest} : Props) {
    const cursor = useReplayStore(s => s.cursor)
    const rec = searchLatest(sessionBest, cursor)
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
        rows.push({
            driverNumber: driver.driver_number, 
            acronym: driver.name_acronym, 
            teamColor: `#${driver.team_colour}`,
            s1: sectorPoints[0] ? {durationS: sectorPoints[0].duration, state: sectorState(sectorPoints[0], sectors[0].best, cursor)} : null,
            s2: sectorPoints[1] ? {durationS: sectorPoints[1].duration, state: sectorState(sectorPoints[1], sectors[1].best, cursor)} : null,
            s3: sectorPoints[2] ? {durationS: sectorPoints[2].duration, state: sectorState(sectorPoints[2], sectors[2].best, cursor)} : null,
            lastLap: lap ? formatLapTime(lap.duration) : '-',
            best: bestLap ? { durationS: bestLap.duration, setAtMs: bestLap.t} : null,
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
        } 
        return a.best.durationS - b.best.durationS || a.best.setAtMs - b.best.setAtMs
    })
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
            <span className={styles.right}>BEST LAP</span>
        </div>

        {rows.map((row, idx) => (
            <div key={row.driverNumber} className={styles.row}>
            <span className={`${styles.pos} tnum`}>{idx+1}</span>
            <span className={styles.driver}>
                <i className={styles.teamBar} style={{ background: row.teamColor }} />
                <b className={styles.acronym}>{row.acronym}</b>
                <span className={`${styles.num} tnum`}>{row.driverNumber}</span>
            </span>
            <span className={`${styles.right} ${styles.status}`} data-status={row.status}>{row.status}</span>
            <span className={`${styles.right} ${styles.sector} ${styles.sectorFirst} tnum`} data-state={row.s1?.state}>{formatSectorTime(row.s1?.durationS ?? null)}</span>
            <span className={`${styles.right} ${styles.sector} tnum`} data-state={row.s2?.state}>{formatSectorTime(row.s2?.durationS ?? null)}</span>
            <span className={`${styles.right} ${styles.sector} tnum`} data-state={row.s3?.state}>{formatSectorTime(row.s3?.durationS ?? null)}</span>
            <span className={`${styles.right} ${styles.lastLap} tnum`}>{row.lastLap}</span>
            {row.best
                ? <span className={`${styles.right} ${styles.bestLap} tnum`}>{formatLapTime(row.best.durationS)}</span>
                : <span className={`${styles.right} ${styles.noTime}`}>NO TIME</span>}
            </div>
        ))}
        </section>
    );
}


import type { ChampionshipDriver, ChampionshipTeam, Driver, Interval, Lap, Location, Pit, Position, RaceControl, Stint } from '@/lib/types/openf1';
import styles from './RaceView.module.css'
import ReplayControls from '../ReplayControls/ReplayControls';
import TimingTable from '../TimingTable/TimingTable';
import StandingsSidebar from '../StandingsSidebar/StandingsSidebar';
import { useSessionIndexes } from '@/lib/hooks/useSessionIndexes';
import LapCounter from '../LapCounter/LapCounter';
import { useMemo } from 'react';
import { buildTrackStatus } from '@/lib/replay/trackStatus';
import TrackStatusFrame from '../TrackStatusFrame/TrackStatusFrame';
import TrackMap from '../TrackMap/TrackMap';
import FastestLap from '../FastestLap/FastestLap';
import type { CompletedLap } from '@/lib/replay/timeIndex';
import Link from 'next/link';
import TimingTableTemp from '../TimingTableTemp/TimingTableTemp';

type Props = {
    drivers: Driver[],
    positions: Position[],
    intervals: Interval[],
    laps: Lap[],
    pits: Pit[]
    championshipDrivers: ChampionshipDriver[],
    championshipTeams: ChampionshipTeam[],
    raceControl: RaceControl[],
    stints: Stint[],
    location: Location[],
    fastestLap: CompletedLap | null,
    meetingName: string | undefined,
    sessionName: string,
    sessionStartMs: number,
    totalLaps: number,
    sessionKey: string,
    sessionType: string
    meetingKey: string,
    outlineFailed: boolean,
}

const RaceView = ({drivers, positions, intervals, laps, pits, championshipDrivers, championshipTeams, raceControl, stints, location, fastestLap, meetingName, sessionName, sessionStartMs, totalLaps, sessionKey, sessionType, meetingKey, outlineFailed}: Props) => {
    const { positionIndex, intervalIndex, lapIndex, sector1Index, sector2Index, sector3Index, pbIndex, sessionBest, timedLapIndex, completedLaps, pitIndex, stintIndex, lapMilestones } = useSessionIndexes(positions, intervals, laps, pits, stints, sessionStartMs)
    const statusMilestones = useMemo(() => buildTrackStatus(raceControl, sessionStartMs), [raceControl, sessionStartMs])
    return (
    <div className={styles.page}>
        <header className={styles.head}>
        <div className={styles.headLeft}>
            <div>
                <p className={styles.eyebrow}>Race replay</p>
                <h1 className={styles.title}>
                {meetingName ?? `Session #${sessionKey}`} - {sessionName}
                </h1>
            </div>
            <Link href={`/events/${meetingKey}/${sessionKey}/telemetry`} className={styles.linkButton}>Телеметрія</Link>
        </div>
        <LapCounter completedLaps={completedLaps} sessionStartMs={sessionStartMs} totalLaps={totalLaps}/>
        </header>

        <ReplayControls />

        <div className={styles.top}>
        <TrackStatusFrame milestones={statusMilestones}>
        {sessionType === 'Race' ? <TimingTable
            drivers={drivers}
            positionIndex={positionIndex}
            intervalIndex={intervalIndex}
            lapIndex={lapIndex}
            sessionBest={sessionBest}
            pitIndex={pitIndex}
            stintIndex={stintIndex}
            lapMilestones={lapMilestones}
        /> :
        <TimingTableTemp
            drivers={drivers}
            lapIndex={lapIndex}
            timedLapIndex={timedLapIndex}
            S1={sector1Index}
            S2={sector2Index}
            S3={sector3Index}
            pbIndex={pbIndex}
            sessionBest={sessionBest}
        />}
        </TrackStatusFrame>
        <div className={styles.mapColumn}>
        <TrackMap
            location={location}
            milestones={statusMilestones}
            fastestLap={fastestLap}
            sessionKey={Number(sessionKey)}
            sessionStartMs={sessionStartMs}
            drivers={drivers}
            lapIndex={lapIndex}
            lapMilestones={lapMilestones}
            outlineFailed={outlineFailed}/>
        <FastestLap sessionBest={sessionBest} drivers={drivers} />
        </div>
        </div>

        <div className={styles.bottom}>
        <StandingsSidebar drivers={drivers} positionIndex={positionIndex} championshipDrivers={championshipDrivers} championshipTeams={championshipTeams}/>
        </div>
    </div>
    );
}

export default RaceView
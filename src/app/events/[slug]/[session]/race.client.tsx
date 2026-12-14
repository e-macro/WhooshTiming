"use client";

import { useQuery } from "@tanstack/react-query";
import { emptyOnNotFound, openf1 } from "@/lib/api/openf1";
import QueryStateCard, { queryStateOf } from "@/components/QueryState/QueryState";
import { useReplayStore } from "@/store/replayStore";
import { useEffect } from "react";
import { useReplayTick } from "@/lib/hooks/useReplayTick";
import RaceView from "@/components/RaceView/RaceView";
import { findFastestLap } from "@/lib/replay/trackMap";
import { isCompletedLap, lapDateWindow } from "@/lib/replay/timeIndex";
import { toDuration } from "@/lib/replay/duration";

type Props = { sessionKey: string, slug: string };

export default function RaceClient({ sessionKey, slug }: Props) {
  const reset = useReplayStore(s => s.reset)
  useEffect(() => {
    reset()
  }, [sessionKey, reset])
  const setDuration = useReplayStore(s => s.setDuration)
  const drivers = useQuery({
    queryKey: ['drivers', sessionKey],
    queryFn: () => openf1.drivers(Number(sessionKey)),
  })
  const positions = useQuery({
    queryKey: ['positions', sessionKey],
    queryFn: () => openf1.positions(Number(sessionKey)),
  })
  const laps = useQuery({
    queryKey: ['laps', sessionKey],
    queryFn: () => openf1.laps(Number(sessionKey)),
  })
  const session = useQuery({
    queryKey: ['session', sessionKey],
    queryFn: () => openf1.session(Number(sessionKey)),
  })
  const intervals = useQuery({
    queryKey: ['intervals', sessionKey],
    queryFn: () => openf1.intervals(Number(sessionKey)),
    enabled: session.data?.[0].session_type === 'Race'
  })
  const pits = useQuery({
    queryKey: ['pits', sessionKey],
    // Pits are optional: 2026 has none outside races and sprints (OpenF1 answers 404).
    queryFn: () => emptyOnNotFound(openf1.pits(Number(sessionKey))),
  })
  const driversStandings = useQuery({
    queryKey: ['driversStandings', sessionKey],
    queryFn: () => openf1.championshipDrivers(Number(sessionKey)),
    enabled: session.data?.[0].session_type === 'Race'
  })
  const teamsStandings = useQuery({
    queryKey: ['teamsStandings', sessionKey],
    queryFn: () => openf1.championshipTeams(Number(sessionKey)),
    enabled: session.data?.[0].session_type === 'Race'
  })
  const raceControl = useQuery({
    queryKey: ['raceControl', sessionKey],
    queryFn: () => openf1.raceControl(Number(sessionKey)),
  })
  const stints = useQuery({
    queryKey: ['stints', sessionKey],
    queryFn: () => openf1.stints(Number(sessionKey)),
  })
  const meeting = useQuery({
    queryKey: ['meeting', session.data?.[0]?.meeting_key],
    queryFn: () => openf1.meeting(session.data![0].meeting_key),
    enabled: !!session.data?.[0]
  })
  
  const completedLap = laps.data?.filter(isCompletedLap) ?? []
  const fastestLap = findFastestLap(completedLap)
  const location = useQuery({
    queryKey: ['location', sessionKey, fastestLap?.driver_number, fastestLap?.lap_number],
    queryFn: () => {
      const {dateFrom, dateTo} = lapDateWindow(fastestLap!)
      return openf1.location(Number(sessionKey), fastestLap!.driver_number, dateFrom, dateTo)
    },
    enabled: !!fastestLap
  })
  const queries = [drivers, positions, laps, session, pits, raceControl, stints];
  const state = queryStateOf(queries)
  useReplayTick()
  useEffect(() => {
    if (!session.data?.[0] || !positions.data || !laps.data) {
      return
    }
    const startMs = new Date(session.data[0].date_start).getTime()
    const duration = toDuration(positions.data, laps.data, startMs)
    setDuration(duration);
  }, [setDuration, session.data, positions.data, laps.data])
  
  if (state.isPending) {
    return <QueryStateCard variant="loading" text={state.loadingText} />
  }
  if (state.isError) {
    return <QueryStateCard variant="error" text="Ох йойки! Щось пішло не так. Скоро вирішимо проблему!" />
  }
  // Invariant: guards above returned for any pending/error query,
  // so every .data below is defined.
  const sessionType = session.data![0].session_type
  const startMs = new Date(session.data![0].date_start).getTime()
  const totalLaps = laps.data!.reduce((acc, n) => Math.max(acc, n.lap_number), 0)
  return (
    <RaceView 
    drivers={drivers.data!}
    positions={positions.data!} 
    intervals={intervals.data! ?? []} 
    laps={laps.data!}
    pits={pits.data!}
    championshipDrivers={driversStandings.data! ?? []}
    championshipTeams={teamsStandings.data! ?? []}
    raceControl={raceControl.data!}
    stints={stints.data!}
    meetingName={meeting.data?.[0]?.meeting_name}
    sessionName={session.data![0].session_name}
    location={location.data ?? []}
    fastestLap={fastestLap}
    sessionKey={sessionKey} 
    sessionType={sessionType}
    meetingKey={slug}
    totalLaps={totalLaps} 
    sessionStartMs={startMs}
    outlineFailed={location.isError}
    />
  );
}

"use client"

import { openf1 } from "@/lib/api/openf1"
import QueryStateCard, { queryStateOf } from "@/components/QueryState/QueryState"
import type { CompletedLap } from "@/lib/replay/timeIndex"
import { useQueries, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { toFractionSeries } from "@/lib/telemetry/chart"
import TelemetryChart, { type ChartSeries } from "@/components/TelemetryChart/TelemetryChart"
import styles from './telemetry.module.css'
import type { CarData, Driver } from "@/lib/types/openf1"
import { formatLapTime } from "@/lib/format"
import { lapFractionAt, toDistance, toLapFraction } from "@/lib/telemetry/distance"
import { defaultModeChoice, fastestLapNumber, lapTimesOf, pickCompoundLaps, pickSegmentLaps, selectLaps, type ModeChoice } from "@/lib/telemetry/lapSelection"
import type { SessionType } from "@/lib/types/session"
import { buildQualiSegments, type SegmentMilestone } from "@/lib/replay/qualifying"
import { withoutDeletedLaps } from "@/lib/replay/raceControl"
import { buildStintIndex, findCompounds, type Compound } from "@/lib/replay/stints"

type TelemetryEntry = {
    driver: Driver
    lap: CompletedLap
    color: string
    dashed: boolean
}

type Axis = {
        xMax: number,
        x: (i: number) => number[],
        markers: { t: number, label: string }[],
        formatX: (x: number) => string
    }

type ModeType = 'time' | 'distance'

// <option> accepts plain text only, so the label is built as one string.
const lapOptionLabel = (lapNumber: number, seconds: number | undefined) =>
    seconds === undefined ? `LAP ${lapNumber}` : `LAP ${lapNumber} · ${formatLapTime(seconds)}`

type Props = {
    sessionKey: string,
    sessionStartMs: number,
    sessionName: string,
    sessionType: SessionType
}

export default function TelemetryClient({ sessionKey, sessionStartMs, sessionName, sessionType }: Props) {
    const [driverNumbers, setDriverNumbers] = useState<number[] | null>(null)
    const [choice, setChoice] = useState<ModeChoice | null>(null)
    const [hoverT, setHoverT] = useState<number | null>(null)
    const [segment, setSegment] = useState<SegmentMilestone['segment'] | null>(null)
    const [compound, setCompound] = useState<Compound | null>(null)
    const [axisMode, setAxisMode] = useState<ModeType>('distance')
    const drivers = useQuery({
        queryKey: ['drivers', sessionKey],
        queryFn: () => openf1.drivers(Number(sessionKey))
    })
    const laps = useQuery({
        queryKey: ['laps', sessionKey],
        queryFn: () => openf1.laps(Number(sessionKey)),
    })
    const raceControl = useQuery({
            queryKey: ['raceControl', sessionKey],
            queryFn: () => openf1.raceControl(Number(sessionKey)),
            enabled: sessionType === 'Qualifying'
        }
    )
    const stints = useQuery({
        queryKey: ['stints', sessionKey],
        queryFn: () => openf1.stints(Number(sessionKey)),
        enabled: sessionType === 'Practice'
    })
    const milestones = buildQualiSegments(raceControl.data ?? [], sessionStartMs)
    const defaultSegment = milestones.at(-1)?.segment ?? 1
    const activeSegment = segment ?? defaultSegment
    const rcMessages = (raceControl.data ?? []).map(r => r.message)
    const lapsWithoutDeleted = withoutDeletedLaps(laps.data ?? [], rcMessages)
    const practiceLaps = compound === null ? (laps.data ?? []) : pickCompoundLaps(laps.data ?? [], buildStintIndex(stints.data ?? []), compound)
    const selectableLaps = sessionType === 'Qualifying' 
    ? pickSegmentLaps(lapsWithoutDeleted, milestones, sessionStartMs, activeSegment)
    : sessionType === 'Practice' 
    ? practiceLaps
    : laps.data ?? []
    const numbersWithLaps = new Set(
        (selectableLaps).filter(l => l.lap_duration !== null).map(l => l.driver_number)
    )
    const driversWithLaps = (drivers.data ?? []).filter(d => numbersWithLaps.has(d.driver_number))
    const activeDrivers = driverNumbers ?? (driversWithLaps[0] ? [driversWithLaps[0].driver_number] : [])
    const toggleDriver = (d: number) => {
        const selected = activeDrivers.includes(d)
        if(selected && activeDrivers?.length === 1) {
            return
        } 
        setDriverNumbers(selected ? activeDrivers.filter(n => n !== d) : [...activeDrivers, d])
    }
    const lapNumbers = new Set<number>()
    for (const lap of selectableLaps) {
        if (lap.lap_duration === null) {
            continue
        }
        lapNumbers.add(lap.lap_number)
    }
    const sortedLapNumbers = Array.from(lapNumbers).sort((a, b) => a - b)
    const firstDriverLapTimes = lapTimesOf(selectableLaps, activeDrivers[0])
    const activeChoice = choice ?? defaultModeChoice(sessionType, selectableLaps, activeDrivers[0])
    const activeLapNumber = activeChoice.mode === 'lapNumber' ? activeChoice.number : null
    const lapByDriver = selectLaps(selectableLaps, activeChoice)
    function handleLapMode(): void {
        if(activeChoice.mode === 'lapNumber') {
            return
        }
        if(activeDrivers[0] === undefined) {
            return
        }
        const lapNumber = fastestLapNumber(selectableLaps, activeDrivers[0])
        if(lapNumber === null) {
                return
        }
        setChoice({mode: 'lapNumber', number: lapNumber})
        setHoverT(null)
    }
    function handleSegmentChange(segment: SegmentMilestone['segment']): void {
        setSegment(segment)
        setChoice(null)
        setHoverT(null)
    }
    function handleCompoundChange(next: Compound | null): void {
        setCompound(next)
        setChoice(null)
        setHoverT(null)
    }
    const compounds = findCompounds(stints.data ?? [])
    const entries: TelemetryEntry[] = []
    const seen = new Set<string>()
    for (const num of activeDrivers) {
        const driver = drivers.data?.find(d => d.driver_number === num)
        const lap = lapByDriver.get(num)
        if(!driver || !lap) continue
        const color = `#${driver.team_colour}`
        const dashed = seen.has(color)
        seen.add(color)
        entries.push({ driver, lap, color, dashed })
    }
    
    const results = useQueries({
        queries: entries.map(({ driver, lap }) => ({
            queryKey: ['carData', sessionKey, driver.driver_number, lap.lap_number],
            queryFn: () => {
            const dateFrom = lap.date_start
            const dateTo = new Date(new Date(dateFrom).getTime() + lap.lap_duration * 1000).toISOString()
            return openf1.carData(Number(sessionKey), driver.driver_number, dateFrom, dateTo)
            },
            staleTime: Infinity,
        })),
    })
    const first = entries[0]
    const lapDuration = entries
        .flatMap(e => e.lap)
        .reduce((acc, l) => Math.max(acc, l.lap_duration*1000), 0)
    const sectorMoments = first?.lap.duration_sector_1 && first.lap.duration_sector_2 
    ? [
        { ms: first.lap.duration_sector_1 * 1000, label: 'S2'},
        { ms: (first.lap.duration_sector_1 + first.lap.duration_sector_2) * 1000, label: 'S3'}
    ]
    : []
    const perDriver =  
        entries.map((e, i) => {
            const records = results[i].data ?? []
            const lapStartMs = Date.parse(e.lap.date_start)
            return {
            records,
            times: records.map(r => (Date.parse(r.date) - lapStartMs)) ,
            fractions: toLapFraction(toDistance(records))
        }})
    const firstTimes = (results[0]?.data ?? []).map(r => ({t : Date.parse(r.date) - Date.parse(entries[0].lap.date_start ?? 0)}))
    const axis: Axis = axisMode === 'distance'
        ? {
            xMax: 1,
            x: (i: number) => perDriver[i]?.fractions,
            markers: sectorMoments.flatMap(s => {
                const t = lapFractionAt(firstTimes, perDriver[0]?.fractions, s.ms)
                return t === null ? [] : [{t, label: s.label}]
            }),
            formatX: x => `${Math.round(x*100)}%`
        }
        : {
            xMax: lapDuration,
            x: (i: number) => perDriver[i]?.times,
            markers: sectorMoments.map(s => ({ t: s.ms, label: s.label})),
            formatX: x => formatLapTime(x / 1000)
        }
    // const lapStartMs = selectedLap ? Date.parse(selectedLap.date_start) : 0
    const seriesFor = (pick: (r: CarData) => number): ChartSeries[] => 
        entries.map((e, i) => ({
            points: toFractionSeries(perDriver[i].records, axis.x(i), pick),
            label: e.driver.name_acronym,
            color: e.color,
            dashed: e.dashed,
        }))
    const speedSeries = seriesFor(r => r.speed)
    const maxSpeed = speedSeries
        .flatMap(s => s.points)
        .reduce((acc, p) => Math.max(acc, p.value), 0)
    const yMaxSpeed = Math.ceil(maxSpeed / 50) * 50
    const state = sessionType === 'Qualifying' 
    ? queryStateOf([drivers, laps, raceControl]) 
    : sessionType === 'Practice' 
    ? queryStateOf([drivers, laps, stints]) 
    : queryStateOf([drivers, laps])
    if (state.isPending) {
        return <QueryStateCard variant="loading" text={state.loadingText} />
    }
    if (state.isError) {
        return <QueryStateCard variant="error" text="Ох йойки! Щось пішло не так. Скоро вирішимо проблему!" />
    }
    return (<div className={styles.page}>
        <div className={styles.head}>
            <div>
                <p className={styles.eyebrow}>Телеметрія</p>
                <h1 className={styles.title}>
                    {activeChoice.mode === 'lapNumber' && `LAP ${activeChoice.number} - `}
                    {entries.map((e, i) => (
                        <span
                        key={e.driver.driver_number}
                        > {i > 0 && " vs "}{activeChoice.mode === 'fastest' && `LAP ${e.lap.lap_number} - `}{e.driver.name_acronym} #{e.driver.driver_number} {formatLapTime(e.lap.lap_duration)} </span>
                    ))}
                </h1>
            </div>
            <div className={styles.controls}>
                <div className={styles.toggle} role="group" aria-label="Вісь графіка">
                    <button
                        type="button"
                        className={styles.toggleButton}
                        onClick={() => {setAxisMode('distance'); setHoverT(null)}}
                        aria-pressed={axisMode === 'distance'}
                    >DISTANCE</button>
                    <button
                        type="button"
                        className={styles.toggleButton}
                        onClick={() => {setAxisMode('time'); setHoverT(null)}}
                        aria-pressed={axisMode === 'time'}
                    >TIME</button>
                </div>
                <div className={styles.toggle} role="group" aria-label="Які кола порівнювати">
                    <button
                        type="button"
                        className={styles.toggleButton}
                        onClick={() => handleLapMode()}
                        aria-pressed={activeChoice.mode === 'lapNumber'}
                    >LAP</button>
                    <button
                        type="button"
                        className={styles.toggleButton}
                        onClick={() => {
                            setChoice({mode: 'fastest'})
                            setHoverT(null)
                        }}
                        aria-pressed={activeChoice.mode === 'fastest'}
                    >FASTEST</button>
                </div>
                {/* One button per segment that actually ran — a session stopped before Q3 has no Q3 */}
                {sessionType === 'Qualifying' && (
                    <div className={styles.toggle} role="group" aria-label="Сегмент кваліфікації">
                        {milestones.map(m => (
                            <button
                                key={m.segment}
                                type="button"
                                className={styles.toggleButton}
                                onClick={() => handleSegmentChange(m.segment)}
                                aria-pressed={activeSegment === m.segment}
                            >{sessionName === 'Sprint Qualifying' ? `SQ${m.segment}` : `Q${m.segment}`}</button>
                        ))}
                    </div>
                )}
                {sessionType === 'Practice' && (
                    <div className={styles.toggle} role="group" aria-label="Тип гуми">
                        <button
                                type="button"
                                className={styles.toggleButton}
                                onClick={() => handleCompoundChange(null)}
                                aria-pressed={compound === null}
                            >УСІ</button>
                        {compounds.map(c => (
                            <button
                                key={c}
                                type="button"
                                className={styles.toggleButton}
                                onClick={() => handleCompoundChange(c)}
                                aria-pressed={compound === c}
                                data-compound={c}
                            >{c}</button>
                        ))}
                    </div>
                )}
                    {activeChoice.mode === 'lapNumber' && <select value={activeLapNumber ?? ''} onChange={(e) => {
                            setChoice({mode: 'lapNumber', number: Number(e.target.value)})
                            }}
                            className={styles.select}
                            aria-label="Номер кола"
                        >
                        {sortedLapNumbers.map((l) => (
                            <option value={l} key={l}>
                                {lapOptionLabel(l, firstDriverLapTimes.get(l))}
                            </option>
                        ))}
                </select>}
            </div>
                <div className={styles.chips}>
                    {drivers.data!.map(d => {
                        const selected = activeDrivers.includes(d.driver_number)
                        return (
                            <button
                            key={d.driver_number}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleDriver(d.driver_number)}
                            className={`${styles.chip} ${selected ? styles.chipActive : ""}`}
                            style={{ "--team-color": `#${d.team_colour}` } as React.CSSProperties}
                            disabled={!lapByDriver.has(d.driver_number)}
                            >
                                {d.name_acronym}
                            </button>
                        )
                    })}
                </div>
        </div>
        {entries.length === 0
        ?   <p className={styles.empty}>Для цього вибору немає телеметрії</p>
        :   <div className={styles.charts}>
            <TelemetryChart
                series={speedSeries}
                xMax={axis.xMax}
                yMin={0}
                yMax={yMaxSpeed}
                label="SPEED"
                unit="km/h"
                markers={axis.markers}
                formatX={axis.formatX}
                hoverT={hoverT}
                onHoverChange={setHoverT}
            />
            <TelemetryChart
                series={seriesFor(r => r.throttle)}
                xMax={axis.xMax}
                yMin={0}
                yMax={100}
                label="THROTTLE"
                unit="%"
                markers={axis.markers}
                formatX={axis.formatX}
                hoverT={hoverT}
                onHoverChange={setHoverT}
            />
            <TelemetryChart
                series={seriesFor(r => r.brake)}
                xMax={axis.xMax}
                yMin={0}
                yMax={100}
                label="BRAKE"
                markers={axis.markers}
                formatX={axis.formatX}
                hoverT={hoverT}
                onHoverChange={setHoverT}
            />
        </div>}
    </div>)
}
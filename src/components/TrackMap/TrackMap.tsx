'use client'

import type { Driver, Location } from "@/lib/types/openf1";
import { applyTransform, buildTicks, carPositionAt, computeTrackTransform, findSectorBoundaryIndexes, hasUsableOutline, MIN_OUTLINE_UNIQUE_RATIO, buildSVGSegments } from "@/lib/replay/trackMap";
import styles from "./TrackMap.module.css";
import type { TrackStatusMilestone } from "@/lib/replay/trackStatus";
import { useReplayStore } from "@/store/replayStore";
import { buildTimeIndex, isDriverOut, LAP_THRESHOLD, searchLatest, type CompletedLap, type LapMilestone } from "@/lib/replay/timeIndex";
import { useMemo } from "react";
import { useLocationWindows } from "@/lib/hooks/useLocationWindows";
import type { useSessionIndexes } from "@/lib/hooks/useSessionIndexes";

const VIEW_BOX_SIZE = 500;
/* Track stroke is centered on the path, so half of it pokes past the
   outermost points — widen the "camera" instead of shrinking the world. */
const VIEW_BOX_PAD = 12;
/* Sector-boundary cut: half-length of the background-coloured tick that
   "erases" a constant-width slice of the stroke (track is 10 wide). */
const TICK_HALF_LEN = 9;

/* Broadcast-style status wording (timing-screen terms stay English). */
const STATUS_LABEL = {
  yellow: "YELLOW FLAG",
  sc: "SAFETY CAR",
  vsc: "VIRTUAL SAFETY CAR",
  red: "RED FLAG",
  chequered: "CHEQUERED FLAG",
} as const;

type Props = {
  location: Location[],
  milestones: TrackStatusMilestone[],
  fastestLap: CompletedLap | null,
  drivers: Driver[],
  lapIndex: ReturnType<typeof useSessionIndexes>['lapIndex'],
  lapMilestones: LapMilestone[]
  sessionKey: number,
  sessionStartMs: number,
  outlineFailed: boolean
}

export default function TrackMap({ location, milestones, fastestLap, drivers, lapIndex, lapMilestones, sessionKey, sessionStartMs, outlineFailed }: Props) {
  const cursor = useReplayStore(s => s.cursor)
  const rec = searchLatest(milestones, cursor)
  const windowRecords = useLocationWindows(sessionKey, sessionStartMs)
  const carIndex = useMemo(
    () => buildTimeIndex(windowRecords, sessionStartMs, r => ({x: r.x, y: r.y}), r => new Date(r.date).getTime()),
    [windowRecords, sessionStartMs]
  )
  const isUsable = useMemo(() => hasUsableOutline(location, MIN_OUTLINE_UNIQUE_RATIO), [location])
  const transform = useMemo(() => computeTrackTransform(location, VIEW_BOX_SIZE), [location])
  const points = useMemo(() => transform === null ? [] : location.map(p => applyTransform(p, transform)), [location, transform])
  const boundaries = useMemo(() => fastestLap ? findSectorBoundaryIndexes(location, fastestLap) : null, [location, fastestLap])
  const segments = useMemo(() => buildSVGSegments(points, boundaries), [points, boundaries])
  const ticks = useMemo(() => buildTicks(points, boundaries, TICK_HALF_LEN), [points, boundaries])
  const status = rec?.status ?? 'green'
  const outlineProblem = 
      outlineFailed ? 'Карта траси недоступна для цієї сесії' //HTTP 404
    : location.length === 0 ? 'Завантажується контур траси...' //Loading
    : !isUsable ? 'Карта траси недоступна для цієї сесії' //DB gives bad data
    : null
  if (outlineProblem) {
    return (
      <section className={`card ${styles.placeholder}`} aria-label="Карта траси">
        <span className={styles.heading}>Карта траси</span>
        <p className={styles.text}>{outlineProblem}</p>
      </section>
    );
  }

  return (
    <section className={`card ${styles.wrap}`} aria-label="Карта траси">
      <div className={styles.headRow}>
        <span className={styles.heading}>Карта траси</span>
        {status !== "green" && (
          <span className={styles.statusLabel} data-status={status} role="status">
            {STATUS_LABEL[status]}
          </span>
        )}
      </div>
      <svg
        className={styles.svg}
        viewBox={`-${VIEW_BOX_PAD} -${VIEW_BOX_PAD} ${VIEW_BOX_SIZE + VIEW_BOX_PAD * 2} ${VIEW_BOX_SIZE + VIEW_BOX_PAD * 2}`}
        role="img"
        aria-label="Контур траси"
        data-status={status}
      >
        {segments.map((attr, i) => (
          <polyline key={i} points={attr} className={styles.track} />
        ))}
        {ticks.map((t, i) => (
          <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} className={styles.cut} />
        ))}
        {transform && drivers.map(d => {
          if(isDriverOut(lapIndex, lapMilestones, d.driver_number, cursor, LAP_THRESHOLD)) return null
          const point = carPositionAt(carIndex, d.driver_number, cursor)
          if(point === null) return null
          const pos = applyTransform(point, transform)
          return (
            <g key={d.driver_number} transform={`translate(${pos.x} ${pos.y})`}>
              <circle r={7} fill={`#${d.team_colour}`} className={styles.car} />
              <rect x={-15} y={-26} width={30} height={13} rx={4} className={styles.carLabelBox} />
              <text x={0} y={-16} className={styles.carLabel}>
                {d.name_acronym}
              </text>
            </g>
          )
        })}
      </svg>
    </section>
  );
}

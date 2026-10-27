import styles from './TrackOutline.module.css'
import { outlineCascade } from "@/lib/circuits/loadOutline"
import { buildSVGSegments, buildTicks, normalizeTrackPoints } from "@/lib/replay/trackMap"

type Params = {
    circuitKey: number,
    nowMs: number
}

const HERO_VIEWBOX_SIZE = 500 
const VIEW_BOX_PAD = 12;
const HERO_TICK_HALF_LEN = 9

/* Same box for "loading" (Suspense fallback) and "unavailable", so the hero
   keeps its size whichever of the three states it is in. */
export function OutlinePlaceholder({ text }: { text: string }) {
    return (
        <div className={styles.placeholder}>
            <span className={styles.placeholderText}>{text}</span>
        </div>
    )
}

export default async function TrackOutline({circuitKey, nowMs}: Params) {
    const outline = await outlineCascade(circuitKey, nowMs)
    if (outline === null) {
        return <OutlinePlaceholder text="Карта траси тимчасово недоступна" />
    }
    const points = normalizeTrackPoints(outline.points, HERO_VIEWBOX_SIZE)
    const segments = buildSVGSegments(points, outline.boundaries)
    const ticks = buildTicks(points, outline.boundaries, HERO_TICK_HALF_LEN)
    return (
    <svg
        className={styles.svg}
        viewBox={`-${VIEW_BOX_PAD} -${VIEW_BOX_PAD} ${HERO_VIEWBOX_SIZE + VIEW_BOX_PAD * 2} ${HERO_VIEWBOX_SIZE + VIEW_BOX_PAD * 2}`}
        role="img"
        aria-label="Контур траси"
    >
        {segments.map((attr, i) => (
            <polyline key={i} points={attr} className={styles.track} />
        ))}
        {ticks.map((t, i) => (
            <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} className={styles.cut} />
        ))}
    </svg>
    )
}
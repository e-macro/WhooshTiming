import { ApiError, openf1 } from "../api/openf1";
import { isCompletedLap, lapDateWindow } from "../replay/timeIndex";
import { findFastestLap, findSectorBoundaryIndexes, hasUsableOutline, MIN_OUTLINE_UNIQUE_RATIO, type Point, type SectorBoundaries } from "../replay/trackMap";
import { getOutlineCandidates } from "./outline";

export type Outline = {
    points: Point[]
    boundaries: SectorBoundaries | null
}

export async function outlineCascade(circuitKey: number, nowMs: number): Promise<Outline | null> {
    const sessions = await openf1.sessionsByCircuit(circuitKey)
        .catch(err => {
            if(err instanceof ApiError) {
                return []
            } else throw err
        })
    const candidates = getOutlineCandidates(sessions, nowMs)
    for (const candidate of candidates) {
        try {
            const laps = await openf1.laps(candidate.session_key)
            const completedLaps = laps.filter(isCompletedLap)
            const fastestLap = findFastestLap(completedLaps)
            if (fastestLap === null) continue
            const {dateFrom, dateTo} = lapDateWindow(fastestLap)
            const location = await openf1.location(
                candidate.session_key, 
                fastestLap.driver_number,
                dateFrom,
                dateTo
            )
            if (!hasUsableOutline(location, MIN_OUTLINE_UNIQUE_RATIO)) continue
            const boundaries = findSectorBoundaryIndexes(location, fastestLap)
            const points = location.map(l => ({x: l.x, y: l.y}))
            return {points, boundaries}
        } 
        catch (error) {
            if (!(error instanceof ApiError)) {
                throw error
            }
        }
    }
    return null
}
import { ApiError, openf1 } from "../api/openf1"
import type { Session } from "../types/openf1"

export type RaceWinner = {
    year: number,
    driverName: string,
    teamName: string,
    teamColor: string,
    sessionKey: number,
    meetingKey: number
}

const RACE_LIST_LIMIT = 5

export function getPreviousRaces(sessions: Session[], meetingStartMs: number): Session[] {
    const raceSessions = sessions
    .filter(s => s.session_name === 'Race' &&
        new Date(s.date_end).getTime() < meetingStartMs &&
        s.is_cancelled === false
    )
    return raceSessions
            .sort((a, b) => 
            new Date(b.date_end).getTime() - new Date(a.date_end).getTime())
            .slice(0, RACE_LIST_LIMIT)
}

export async function fetchRaceWinner(session: Session): Promise<RaceWinner> {
    const [raceResults, drivers] = await Promise.all(
        [openf1.sessionResult(session.session_key),
        openf1.drivers(session.session_key)]
    )
    const raceWinnerResult = raceResults.find(w => w.position === 1)
    if (raceWinnerResult === undefined) {
        throw new Error(`could not find P1 in session ${session.session_key}`)
    }
    const driver = drivers
        .find(d => d.driver_number === raceWinnerResult.driver_number)
    if(driver === undefined) {
        throw new Error(`could not find driver ${raceWinnerResult.driver_number} with pos 1 for ${session.session_key}`)
    }
    return {
        year: session.year,
        driverName: driver.full_name,
        teamName: driver.team_name,
        teamColor: `#${driver.team_colour}`,
        sessionKey: session.session_key,
        meetingKey: session.meeting_key
    }
}

export async function fetchPreviousWinners(circuitKey: number, meetingStartMs: number): Promise<RaceWinner[]> {
    const sessions = await openf1.sessionsByCircuit(circuitKey)
            .catch(err => {
                if (err instanceof ApiError){
                    return []
                } throw err
            })
    const raceSessions = getPreviousRaces(sessions, meetingStartMs)
    /* Any API failure (429, 404, 500, etc.) is unsignificant in this case so it drops
    just tat race: the list is secondary, a partial list beats an error on the page
    */
    const raceWinners = await Promise.allSettled(raceSessions.map(race => fetchRaceWinner(race)))
            .then(res => res
                .filter(r => r.status !== 'rejected')
                .map(r => r.value)
            )
    return raceWinners
}
import type { Session } from "../types/openf1"

const CANDIDATE_LIST_LIMIT = 3 // API can give false data twice, so we'll take 3 candidates
const PRIORITY_SESSIONS = ['Qualifying', 'Sprint Qualifying', 'Practice 3', 'Practice 2', 'Practice 1']

export function getOutlineCandidates(sessions: Session[], nowMs: number): Session[] {
    const sessionList: Session[] = sessions.filter(s => 
        new Date(s.date_end).getTime() < nowMs && 
        s.is_cancelled === false &&
        PRIORITY_SESSIONS.includes(s.session_name)
    )
    return sessionList
            .sort((a, b) => 
            PRIORITY_SESSIONS.indexOf(a.session_name) - PRIORITY_SESSIONS.indexOf(b.session_name) || 
            new Date(b.date_end).getTime() - new Date(a.date_end).getTime())
            .slice(0, CANDIDATE_LIST_LIMIT)
}
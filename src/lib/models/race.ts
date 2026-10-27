import type { Meeting, Session } from "@/lib/types/openf1"

export type MeetingListItem = {
    slug: string,
    name: string,
    circuit: string,
    country: string,
    dateStart: string,
    dateEnd: string,
    gmtOffset: string,
    round: number | null,
    status: 'past' | 'upcoming' | 'cancelled'
}

export type SessionListItem = {
    sessionKey: string,
    meetingKey: string,
    sessionName: string,
    dateStart: string,
    gmtOffset: string,
    status: 'past' | 'upcoming' | 'cancelled'
}

export function toMeetingListItem(meeting: Meeting, nowMs: number): Omit<MeetingListItem, 'round'> {
    return {
        slug: String(meeting.meeting_key),
        name: meeting.meeting_name,
        circuit: meeting.circuit_short_name,
        country: meeting.country_name,
        dateStart: meeting.date_start,
        dateEnd: meeting.date_end,
        gmtOffset: meeting.gmt_offset,
        status: meeting.is_cancelled ? 'cancelled'
            : new Date(meeting.date_start).getTime() > nowMs ? 'upcoming'
            : 'past'
    }
}

export function toSessionListItem(meeting: string, session: Session, nowMs: number): SessionListItem {
    return {
        sessionKey: String(session.session_key),
        meetingKey: meeting,
        sessionName: session.session_name,
        dateStart: session.date_start,
        gmtOffset: session.gmt_offset,
        status: session.is_cancelled ? 'cancelled'
            : new Date(session.date_start).getTime() > nowMs ? 'upcoming'
            : 'past'
    }
}

export function findLastPastSession(sessions: Session[], nowMs: number): Session | null {
    let best: Session | null = null
    for (const session of sessions) {
        const dateStart = new Date(session.date_start).getTime()
        if(dateStart > nowMs) {
            continue
        } 
        else if (best === null || dateStart > new Date(best.date_start).getTime()) {
            best = session
        }
    }
    return best
}

export function buildMeetingList( meetings: Meeting[], nowMs: number): MeetingListItem[] {
    const meetingsList: MeetingListItem[] = []
    let counter = 0
    const ordered = meetings.toSorted((a, b) => new Date(a.date_start).getTime() - new Date(b.date_start).getTime())
    for (const meeting of ordered) {
        if (!meeting || meeting.meeting_name === 'Pre-Season Testing') { //Ignoring testings could be temporary if we will use them in list as separate items or we wont count them as rounds
            continue
        }
        const base = toMeetingListItem(meeting, nowMs)
        const round = base.status === 'cancelled' ? null : ++counter
        meetingsList.push({ ...base, round})
    }
    return meetingsList
}

export function buildSessionList( meetingKey: string, sessions: Session[], nowMs: number) : SessionListItem[] {
    const sessionList: SessionListItem[] = []
    for (const session of sessions) {
        if (!session) {
            continue
        }
        const base = toSessionListItem(meetingKey, session, nowMs)
        sessionList.push({ ...base })
    }
    return sessionList
}

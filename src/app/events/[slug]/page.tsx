import SessionCard from "@/components/SessionCard/SessionCard";
import { openf1 } from "@/lib/api/openf1";
import { buildSessionList } from "@/lib/models/race";
import type { Session } from "@/lib/types/openf1";
import type { Metadata } from "next";

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const meeting = await openf1.meeting(Number(slug))
  return {
    title: `${meeting[0].meeting_name}`,
    description: `Обирай та дивись таймінги будь-якої сесії події ${meeting[0].meeting_name}`,
  }
}

export default async function MeetingPage({ params }: Props) {
    const { slug } = await params;
    // Same issue as for meetings page
    // eslint-disable-next-line react-hooks/purity
    const nowMs = Date.now()
    const sessions: Session[] = await openf1.sessions(Number(slug))
    const sessionList = buildSessionList(slug, sessions, nowMs)
    const nextSlug = sessionList.find(r => r.status === 'upcoming')?.sessionKey
    
    return (
        <div>
            {sessionList.map(session => (
                <SessionCard key={session.sessionKey} {...session} isNext={session.sessionKey === nextSlug}/>
            ))}
        </div>
    )
}

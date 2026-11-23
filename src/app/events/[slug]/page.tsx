import SessionCard from "@/components/SessionCard/SessionCard";
import TrackOutline from "@/components/TrackOutline/TrackOutline";
import Placeholder from "@/components/Placeholder/Placeholder";
import CircuitWinners from "@/components/CircuitWinners/CircuitWinners";
import { openf1 } from "@/lib/api/openf1";
import CircuitFacts from "@/components/CircuitFacts/CircuitFacts";
import { formatMeetingSlot } from "@/lib/format";
import { buildSessionList } from "@/lib/models/race";
import type { Session } from "@/lib/types/openf1";
import type { Metadata } from "next";
import { Suspense } from "react";
import styles from "./meeting.module.css";
import { getCircuitInfo } from "@/lib/circuits/circuit";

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
    const meeting = await openf1.meeting(Number(slug))
    const sessionList = buildSessionList(slug, sessions, nowMs)
    const nextSlug = sessionList.find(r => r.status === 'upcoming')?.sessionKey
    const circuitInfo = getCircuitInfo(meeting[0].circuit_key)
    return (
        <section className={styles.page}>
            <header className={`card ${styles.hero}`}>
                <div className={styles.heroText}>
                    <p className={styles.eyebrow}>{meeting[0].circuit_short_name} · {meeting[0].country_name}</p>
                    <h1 className={styles.title}>{meeting[0].meeting_name}</h1>
                    <time className={`${styles.dates} tnum`} dateTime={meeting[0].date_start}>
                        {formatMeetingSlot(meeting[0].date_start, meeting[0].date_end, meeting[0].gmt_offset)}
                    </time>
                </div>
                <div className={styles.outline}>
                    <Suspense fallback={<Placeholder text="Завантажується контур…" />}>
                        <TrackOutline circuitKey={meeting[0].circuit_key} nowMs={nowMs}/>
                    </Suspense>
                </div>
            </header>
            <h2 className={styles.sectionTitle}>Сесії</h2>
            <div className={styles.sessions}>
                {sessionList.map(session => (
                    <SessionCard key={session.sessionKey} {...session} isNext={session.sessionKey === nextSlug}/>
                ))}
            </div>
            {circuitInfo !== null && (
                <>
                    <h2 className={styles.sectionTitle}>Про трасу</h2>
                    <CircuitFacts info={circuitInfo} />
                </>
            )}
            <h2 className={styles.sectionTitle}>Попередні переможці (до цього Гран-Прі)</h2>
            <div className={styles.winners}>
                <Suspense fallback={<Placeholder text="Завантажуються переможці…" />}>
                    <CircuitWinners
                        circuitKey={meeting[0].circuit_key}
                        meetingStartMs={new Date(meeting[0].date_start).getTime()}
                    />
                </Suspense>
            </div>
        </section>
    )
}

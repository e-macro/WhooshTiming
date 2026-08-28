import styles from "./races.module.css";
import { openf1 } from "@/lib/api/openf1";
import { buildMeetingList } from "@/lib/models/race";
import Link from "next/link";
import { parseSeason, SEASONS } from "@/lib/seasons";
import type { Metadata } from "next";
import MeetingCard from "@/components/MeetingCard/MeetingCard";

type Props = {
  searchParams: Promise<{ season?: string }>
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { season } = await searchParams
  const validSeason = parseSeason(season)
  return {
    title: `Події · сезон ${validSeason}`,
    description: `Обирай будь-яку подію сезона ${validSeason} року`,
  }
}

export default async function RacesPage({ searchParams }: Props) {
  const { season } = await searchParams
  const validSeason = parseSeason(season)
  // Request time: this is a server component, rendered once per request —
  // Date.now() here is a per-request input, not a render-instability source.
  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now()
  const cacheOpts = validSeason === new Date(nowMs).getFullYear() ? { revalidate: 3600 } : undefined;
  const meetings = await openf1.meetings(validSeason, cacheOpts)
  const meetingsList = buildMeetingList(meetings, nowMs)
  const nextSlug = meetingsList.find(r => r.status === 'upcoming')?.slug
  return (
    <section className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>Гонки</h1>
        <nav className={styles.seasons} aria-label="Вибір сезону">
          {SEASONS.map((year) => (
            <Link
              key={year}
              href={`/events?season=${year}`}
              className={`${styles.chip} ${year === validSeason ? styles.chipActive : ""} tnum`}
            >
              {year}
            </Link>
          ))}
        </nav>
      </header>
      <div className={styles.grid}>
        {meetingsList.toReversed().map((meeting) => (
          <MeetingCard key={meeting.slug} {...meeting} isNext={meeting.slug === nextSlug}/>
        ))}
      </div>
    </section>
  );
}

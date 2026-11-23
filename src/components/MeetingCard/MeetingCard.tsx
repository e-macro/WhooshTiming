import Link from "next/link";
import styles from "./MeetingCard.module.css";
import type { MeetingListItem } from "@/lib/models/race";
import { formatMeetingSlot } from "@/lib/format";
import Countdown from "../Countdown/Countdown";

type Props = MeetingListItem & {
  /** The nearest upcoming race gets a live countdown badge ("Незабаром" until hydration); others are just muted. */
  isNext?: boolean;
};

export default function MeetingCard({ slug, name, circuit, country, dateStart, dateEnd, gmtOffset, round, status, isNext }: Props) {
  const badge =
    status === "cancelled" ? "Скасовано"
    : status === "upcoming" && isNext ? "Незабаром"
    : null;
  // The nearest weekend's badge counts down instead of saying "Незабаром" —
  // same slot in the top row, so every card in the grid keeps the same height.
  const isCountingDown = status === "upcoming" && isNext;

  const content = (
    <>
      <span className={styles.top}>
        {round !== null && <span className={`${styles.round} tnum`}>R{String(round).padStart(2, "0")}</span>}
        {badge && (
          <span className={styles.badge} data-variant={isCountingDown ? "countdown" : undefined}>
            {isCountingDown ? <Countdown start={dateStart} fallback={badge} /> : badge}
          </span>
        )}
      </span>
      <h2 className={styles.name}>{name}</h2>
      <p className={styles.meta}>
        {circuit} · {country}
      </p>
      <time className={`${styles.date} tnum`} dateTime={dateStart}>
        {formatMeetingSlot(dateStart, dateEnd, gmtOffset)}
      </time>
    </>
  );

  if (status === "past") {
    return (
      <Link href={`/events/${slug}`} className={`card ${styles.card}`}>
        {content}
      </Link>
    );
  }

  return (
    <div className={`card ${styles.card}`} data-status={status}>
      {content}
    </div>
  );
}

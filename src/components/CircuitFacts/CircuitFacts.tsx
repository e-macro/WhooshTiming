import type { CircuitInfo } from "@/lib/circuits/circuit";
import { formatLapTime, formatKilometers } from "@/lib/format";
import styles from "./CircuitFacts.module.css";

type Props = {
  info: CircuitInfo;
};

/* Static circuit facts: prose on the left, a short stat list on the right.
   The record time uses the "fastest" purple — same meaning as on the timing table. */
export default function CircuitFacts({ info }: Props) {
  return (
    <div className={`card ${styles.card}`}>
      <p className={styles.description}>{info.description}</p>

      <dl className={styles.stats}>
        <div className={styles.stat}>
          <dt className={styles.label}>Довжина кола</dt>
          <dd className={`${styles.value} tnum`}>{formatKilometers(info.lapLengthM)}</dd>
        </div>
        <div className={styles.stat}>
          <dt className={styles.label}>Перший Гран-прі</dt>
          <dd className={`${styles.value} tnum`}>{info.firstGrandPrixYear}</dd>
        </div>
        <div className={styles.stat}>
          <dt className={styles.label}>Рекорд кола в гонці</dt>
          {info.lapRecord !== null ? (
            <dd className={styles.record}>
              <span className={`${styles.value} tnum`} data-variant="record">
                {formatLapTime(info.lapRecord.timeMs / 1000)}
              </span>
              <span className={styles.holder}>
                {info.lapRecord.driverName} · <span className="tnum">{info.lapRecord.year}</span>
              </span>
            </dd>
          ) : (
            <dd className={styles.empty}>Ще не встановлено</dd>
          )}
        </div>
      </dl>
    </div>
  );
}

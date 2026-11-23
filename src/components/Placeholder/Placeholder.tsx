import styles from "./Placeholder.module.css";

/* Dashed stand-in for content that is loading or missing. It fills whatever box
   its parent gives it — the size belongs to the slot, not to the placeholder,
   so the real content can take the same place without a layout shift. */
export default function Placeholder({ text }: { text: string }) {
  return (
    <div className={styles.placeholder}>
      <span className={styles.text}>{text}</span>
    </div>
  );
}

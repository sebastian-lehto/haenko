import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.main}>
      <section className={styles.panel}>
        <p className={styles.eyebrow}>Private Phase 1 foundation</p>
        <h1>Haenko</h1>
        <p className={styles.lead}>
          A private, single-owner assistant for evidence-backed job-ad
          evaluation.
        </p>
        <p className={styles.status}>
          Live Gemini, authentication, database, and deployment services are
          intentionally disabled until their eligibility and billing decisions
          are resolved.
        </p>

        <a href="/analyze" className={styles.button}>
          Evaluate a job advertisement
        </a>
      </section>
    </main>
  );
}

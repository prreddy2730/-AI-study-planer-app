import styles from './Composer.module.css';

export function TutorSpark() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" className={styles.spark}>
      <defs>
        <linearGradient id="tutor-glint" x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#4796e3" /><stop offset=".55" stopColor="#9177c7" /><stop offset="1" stopColor="#d96570" />
        </linearGradient>
      </defs>
      <path fill="url(#tutor-glint)" d="M12 1.4C12.35 7.9 16.1 11.65 22.6 12C16.1 12.35 12.35 16.1 12 22.6C11.65 16.1 7.9 12.35 1.4 12C7.9 11.65 11.65 7.9 12 1.4Z" />
    </svg>
  );
}

export default function TypingIndicator() {
  return (
    <div className={styles.waiting} data-testid="loading-indicator" role="status">
      <TutorSpark />
      <span>Preparing your explanation</span>
      <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>
    </div>
  );
}

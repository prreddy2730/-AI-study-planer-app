import { useEffect, useState, type RefObject } from 'react';
import { CirclePlay, Pause, Play, RotateCcw, X } from 'lucide-react';
import styles from './page.module.css';

type Props = { videoRef: RefObject<HTMLVideoElement | null> };

export function StudyFilm({ videoRef }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (expanded) videoRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [expanded, videoRef]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !window.matchMedia) return;

    const wide = window.matchMedia('(min-width: 901px)');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: { saveData: boolean } }).connection;
    const stop = () => video.pause();
    const onVisibility = () => {
      if (document.hidden) stop();
    };

    // Autoplay only on first entry. Returning to the tab or resizing never restarts it.
    if (wide.matches && !motion.matches && !connection?.saveData && !document.hidden &&
        !document.activeElement?.closest('main')) {
      void video.play().catch(() => { /* The play button remains available. */ });
    }
    document.addEventListener('visibilitychange', onVisibility);
    wide.addEventListener('change', stop);
    motion.addEventListener('change', stop);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      wide.removeEventListener('change', stop);
      motion.removeEventListener('change', stop);
      stop();
    };
  }, [videoRef]);

  function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;
    if (!video.paused) {
      video.pause();
      return;
    }
    if (video.ended) video.currentTime = 0;
    void video.play().catch(error => {
      if (error.name !== 'AbortError') setFailed(true);
    });
  }

  const Control = playing ? Pause : ended ? RotateCcw : Play;
  const action = playing ? 'Pause' : ended ? 'Replay' : 'Play';

  return (
    <aside className={styles.preview} aria-label="How AI Study Planner works">
      <button
        className={styles.mobileToggle}
        type="button"
        aria-expanded={expanded}
        aria-controls="study-film"
        onClick={() => {
          setExpanded(!expanded);
          if (expanded) videoRef.current?.pause();
          else if (!failed) togglePlayback();
        }}
      >
        {expanded ? <X size={18} aria-hidden /> : <CirclePlay size={18} aria-hidden />}
        {expanded ? 'Close preview' : failed ? 'Study planner preview' : 'See how it works · 16s'}
      </button>
      <div id="study-film" className={styles.film} data-expanded={expanded}>
        <video data-playing={playing}
          ref={videoRef}
          src="/film/study-day.mp4"
          poster="/film/study-day.webp"
          preload="none"
          muted
          playsInline
          width={864}
          height={1080}
          aria-label="A day with AI Study Planner"
          aria-describedby="film-description"
          onPlay={() => { setPlaying(true); setEnded(false); }}
          onPause={() => setPlaying(false)}
          onEnded={() => { setPlaying(false); setEnded(true); }}
          onError={() => setFailed(true)}
        />
        <p id="film-description" className="sr-only">
          A student plans a physics session, asks AI Tutor about wavelength,
          studies with friends and checks the completed session on the dashboard.
        </p>
        {!failed && (
          <button
            type="button"
            className={styles.playback}
            aria-label={action + ' study planner video'}
            onClick={togglePlayback}
          >
            <Control size={17} fill={ended ? 'none' : 'currentColor'} aria-hidden />
          </button>
        )}
      </div>
    </aside>
  );
}

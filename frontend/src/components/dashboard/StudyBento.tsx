import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight, Bell, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight,
  FileText, FolderOpen, GraduationCap, ListChecks, MessageSquare, Pause, Play, Share2, Users,
} from 'lucide-react';
import { useMaterials } from '@/hooks/useMaterials';
import { useNotifications } from '@/hooks/useNotifications';
import type { StudyMaterial } from '@/types/api.types';
import { dayKey } from '@/utils/dateHelpers';
import styles from './StudyBento.module.css';

function uploadDay(file: StudyMaterial) {
  if (!file.uploadedAt) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(file.uploadedAt)) return file.uploadedAt;
  const date = new Date(file.uploadedAt);
  return Number.isFinite(date.getTime()) ? dayKey(date) : '';
}

function FileStrip({files}: {files: StudyMaterial[]}) {
  const [paused, setPaused] = useState(false);
  const scrolls = files.length > 1;
  const recent = files.slice(0, 8);
  return (
    <div className={styles.reel} data-running={scrolls && !paused}>
      <div className={styles.track} data-loop={scrolls}>
        {(scrolls ? [0, 1] : [0]).map(copy => (
          <div key={copy} className={styles.batch} aria-hidden={copy === 1}>
            {recent.map(file => (
              <figure key={file.id} className={styles.sheet}>
                <span><FileText size={16} />{file.fileName?.split('.').pop()?.toUpperCase() || file.fileType || 'Notes'}</span>
                <figcaption>{file.title || file.fileName}</figcaption>
                <p>{file.subjectName || file.subject?.name || file.aiCategorizedSubject || 'Study notes'}</p>
                <i /><i />
              </figure>
            ))}
          </div>
        ))}
      </div>
      {scrolls && (
        <button type="button" className={styles.pause} aria-label={paused ? 'Play file previews' : 'Pause file previews'}
          onClick={() => setPaused(value => !value)}>
          {paused ? <Play size={13} /> : <Pause size={13} />}
        </button>
      )}
    </div>
  );
}

const nodes = [
  {title: 'Subjects', Icon: BookOpen, href: '/subjects'},
  {title: 'Materials', Icon: FolderOpen, href: '/materials'},
  {title: 'AI Tutor', Icon: MessageSquare, href: '/chat'},
  {title: 'Timetable', Icon: CalendarDays, href: '/timetable'},
  {title: 'Study Together', Icon: Users, href: '/study-together'},
];

function Connections() {
  return (
    <div className={styles.network}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {['M16 26 H28 C38 26 38 50 50 50', 'M16 74 H28 C38 74 38 50 50 50',
          'M50 50 C62 50 62 26 72 26 H84', 'M50 50 C62 50 62 74 72 74 H84'].map((path, i) => (
          <g key={path}>
            <path d={path} vectorEffect="non-scaling-stroke" />
            <path className={styles.beam} d={path} pathLength="100" vectorEffect="non-scaling-stroke"
              style={{animationDelay: (i % 2) * .38 + (i < 2 ? 0 : 1.4) + 's'}} />
          </g>
        ))}
      </svg>
      {nodes.map(({title, Icon, href}) => (
        <Link key={title} href={href}><span><Icon size={20} /></span>{title}</Link>
      ))}
    </div>
  );
}

function Alerts() {
  const {data = [], isLoading, isError} = useNotifications();
  const [expanded, setExpanded] = useState(false);
  return (
    <article className={styles.alerts}>
      <header><Bell size={19} /><h3>Notifications</h3>
        {data.length > 3 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>
          {expanded ? 'Show less' : 'View all (' + data.length + ')'}
        </button>}
      </header>
      {data.length ? (
        <ul className={styles.alertList}>
          {data.slice(0, expanded ? data.length : 3).map((item, index) => {
            const Icon = item.type === 'EXAM_ALERT' ? GraduationCap : item.type === 'STUDY_ROOM' ? Users : ListChecks;
            const href = /^\/[a-z][\w-]*(?:[/?#]|$)/i.test(item.actionUrl) ? item.actionUrl : '/dashboard';
            return (
              <li key={item.id} style={{animationDelay: Math.min(index, 3) * 85 + 'ms'}}>
                <Link href={href}>
                  <span data-priority={item.priority}><Icon size={18} /></span>
                  <div><strong>{item.title}</strong><p>{item.message}</p></div>
                  <ChevronRight size={16} />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={styles.empty}>
          <Check size={22} />
          {isLoading ? 'Checking for updates…' : isError ? 'Updates are unavailable right now.' : 'You’re all caught up.'}
        </div>
      )}
    </article>
  );
}

export default function StudyBento({today}: {today: Date}) {
  const {data, isLoading, isError} = useMaterials();
  const [month, setMonth] = useState<Date | null>(null);
  const [selected, select] = useState<string | null>(null);
  const files = useMemo(() => [...(data ?? [])].sort((a,b) => (Date.parse(b.uploadedAt) || 0) - (Date.parse(a.uploadedAt) || 0)), [data]);
  const dates = new Set(files.map(uploadDay));
  const visible = selected ? files.filter(file => uploadDay(file) === selected) : files;
  const shown = month ?? today;
  const year = shown.getFullYear(), m = shown.getMonth();
  const first = new Date(year, m, 1);
  const start = (first.getDay() + 6) % 7;
  const count = new Date(year, m + 1, 0).getDate();
  const shift = (offset: number) => { setMonth(new Date(year, m + offset, 1)); select(null); };
  const filterLabel = selected && new Date(selected + 'T12:00:00').toLocaleDateString('en-GB',{day:'numeric', month:'short'});

  return (
    <section className={styles.workspace} aria-labelledby="study-space">
      <h2 id="study-space">Study workspace</h2>
      <div className={styles.grid}>
        <article className={styles.library} id="saved-files" tabIndex={-1}>
          <header><FileText size={19} /><h3>Saved files</h3></header>
          {visible.length ? <FileStrip files={visible} /> :
            <div className={styles.empty}><FolderOpen size={24} />
              {isLoading ? 'Loading files…' : isError ? 'Couldn’t load your files.' : selected ? 'No uploads on this date.' : 'Upload notes to start your library.'}
            </div>}
          <footer>
            <span aria-live="polite">{visible.length} {visible.length === 1 ? 'file' : 'files'}{filterLabel ? ' · ' + filterLabel : ''}</span>
            <Link href="/materials">All materials <ArrowUpRight size={15} /></Link>
          </footer>
        </article>
        <Alerts />
        <article className={styles.tools}>
          <header><Share2 size={19} /><h3>Connected tools</h3></header>
          <Connections />
        </article>
        <article className={styles.calendar}>
          <header><CalendarDays size={19} /><h3>File calendar</h3>
            {selected && <button type="button" onClick={() => select(null)}>Clear</button>}
          </header>
          <div className={styles.month}>
            <button type="button" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={16} /></button>
            <strong aria-live="polite">{first.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</strong>
            <button type="button" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={16} /></button>
          </div>
          <div className={styles.days}>
            {['M','T','W','T','F','S','S'].map((day,i) => <span key={i}>{day}</span>)}
            {Array.from({length:count}, (_,i) => {
              const date = new Date(year,m,i+1);
              const key = dayKey(date);
              return <button type="button" key={key} data-files={dates.has(key)}
                style={i === 0 ? {gridColumnStart:start+1} : undefined}
                aria-current={key === dayKey(today) ? 'date' : undefined}
                aria-label={date.toLocaleDateString('en-GB',{dateStyle:'long'}) + (dates.has(key) ? ', files available' : '')}
                aria-pressed={key === selected} onClick={() => select(selected === key ? null : key)}>
                {i+1}
              </button>;
            })}
          </div>
          <p aria-live="polite">{filterLabel ? <a href="#saved-files">{filterLabel} · {visible.length} uploaded · View files</a> : 'Select a day to filter saved files.'}</p>
        </article>
      </div>
    </section>
  );
}

import { useEffect, useRef, useState } from 'react';
import { BookOpen, Brain, CalendarDays, ChevronRight, SlidersHorizontal } from 'lucide-react';
import styles from './Composer.module.css';

const sections = [
  {label: 'Learn', icon: BookOpen},
  {label: 'Practice', icon: Brain},
  {label: 'Plan', icon: CalendarDays},
];

type Props = {
  attached: boolean;
  hasContext: boolean;
  onChoose: (text: string) => void;
};

export default function StudyTools({attached, hasContext, onChoose}: Props) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState(0);
  const [minutes, setMinutes] = useState(25);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);

  const topic = attached ? 'the attached material' : hasContext ? 'this topic' : 'the following topic';
  const end = attached || hasContext ? '.' : ' — ';
  const actions = [
    [
      [attached ? 'Summarize' : 'Revision notes', 'Write six short revision points for ' + topic + end],
      ['Explain simply', 'Explain the main ideas in simple language for ' + topic + end],
      ['Worked example', 'Show a worked example step by step for ' + topic + end],
      ['Key topics and formulas', 'List the main topics and formulas in ' + topic + end],
      ['Find YouTube videos', 'Recommend the best YouTube lecture videos and explain ' + topic + end],
    ],
    [
      ['Quiz me', 'Ask me one question at a time about ' + topic + end],
      ['Make flashcards', 'Make five question and answer flashcards for ' + topic + end],
      ['Generate MCQs', 'Create five multiple-choice questions with answers and explanations for ' + topic + end],
      ['Check my work', 'Check my solution, explain my first mistake and help me correct it. My attempt is '],
    ],
    [
      ['Plan a session', 'Plan a ' + minutes + '-minute study session with a short checkpoint for ' + topic + end],
      ['Three-day revision plan', 'Plan three days of revision in ' + minutes + '-minute blocks for ' + topic + end],
    ],
  ][section];

  return (
    <div ref={root} className={styles.tools} onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
      <button type="button" ref={trigger} className={styles.toolButton} title="Study tools"
        aria-label="Study tools" aria-expanded={open} onClick={() => setOpen(!open)}>
        <SlidersHorizontal size={17} /><span>Tools</span>
      </button>
      {open && (
        <div role="group" aria-label="Study actions" className={styles.popover}>
          <div className={styles.tabs}>
            {sections.map(({label, icon: Icon}, i) => (
              <button type="button" key={label} aria-pressed={section === i} title={label}
                aria-label={label} onClick={() => setSection(i)}>
                <Icon size={17} /><span>{label}</span>
              </button>
            ))}
          </div>
          {section === 2 && (
            <div className={styles.duration} role="group" aria-label="Session length" data-long={minutes === 50}>
              {[25, 50].map(n => (
                <button type="button" key={n} aria-pressed={minutes === n} onClick={() => setMinutes(n)}>
                  {n} min
                </button>
              ))}
            </div>
          )}
          {actions.map(([label, text]) => (
            <button className={styles.action} type="button" key={label}
              onClick={() => { setOpen(false); onChoose(text); }}>
              {label} <ChevronRight size={14} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

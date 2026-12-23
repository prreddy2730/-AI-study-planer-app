'use client';

import {StudyObjects} from '@/components/demo/StudyObjects';
import PlannerTour from '@/components/demo/PlannerTour';
import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bot,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  FileText,
  Moon,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { StudyLandscape } from '@/components/StudyLandscape';
import { useThemeStore } from '@/stores/themeStore';
import {
  PRICING_PLANS,
  SIMULATION_SUBJECTS,
  STUDY_WINDOWS,
  synthesizeSlots,
  type StudyWindowOption,
} from './studyPreview';
import styles from './page.module.css';

const features = [
  [
    CalendarDays,
    'A timetable that adapts',
    'Set your exam dates and study hours. Your plan makes room for harder subjects and missed sessions.',
  ],
  [
    FileText,
    'Notes into topics',
    'Upload your course PDFs and see which chapters to cover in each study session.',
  ],
  [
    Bot,
    'A tutor with context',
    'Ask for a worked example, a simpler explanation or a quick quiz on the topic in front of you.',
  ],
  [
    TrendingUp,
    'Progress you can use',
    'Compare your marks and completed sessions to decide where to spend your next hour.',
  ],
] as const;

function StudyPreview() {
  const [subject, setSubject] = useState(SIMULATION_SUBJECTS[0]);
  const [windowId, setWindow] = useState<StudyWindowOption>(subject.defaultWindow);
  const [level, setLevel] = useState(subject.defaultComplexity);
  const [index, setIndex] = useState(0);
  const tier = subject.tiers[level];
  const slots = synthesizeSlots(tier, windowId);
  const active = slots[index];

  function reset(next = SIMULATION_SUBJECTS[0]) {
    setSubject(next);
    setWindow(next.defaultWindow);
    setLevel(next.defaultComplexity);
    setIndex(0);
  }

  return (
    <section id="preview" className={styles.preview} aria-labelledby="preview-title">
      <div className={styles.sectionTop}>
        <div>
          <span className={styles.kicker}>
            <Sparkles size={15} /> Interactive preview
          </span>
          <h2 id="preview-title">Plan a study day</h2>
        </div>
        <button type="button" className={styles.reset} onClick={() => reset()}>
          <RotateCcw size={15} /> Reset example
        </button>
      </div>
      <div className={styles.workspace}>
        <div className={styles.controls}>
          <fieldset>
            <legend>Choose a subject</legend>
            {SIMULATION_SUBJECTS.map((item, i) => (
              <label key={item.id} className={styles.subject}>
                <input
                  type="radio"
                  name="subject"
                  checked={subject.id === item.id}
                  onChange={() => reset(item)}
                />
                <span className={styles.code}>{['CN', 'DS', 'DB'][i]}</span>
                {item.subject}
                <span className={styles.tick}>
                  <Check size={13} />
                </span>
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Time available</legend>
            <div className={styles.options}>
              {STUDY_WINDOWS.map((win) => (
                <label key={win.id}>
                  <input
                    type="radio"
                    name="duration"
                    checked={windowId === win.id}
                    onChange={() => {
                      setWindow(win.id);
                      setIndex(0);
                    }}
                  />
                  {win.label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>
              Difficulty <span>{tier.badge}</span>
            </legend>
            <div className={styles.options}>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} title={subject.tiers[n].label}>
                  <input
                    type="radio"
                    name="difficulty"
                    aria-label={n + ' ' + subject.tiers[n].label}
                    checked={level === n}
                    onChange={() => {
                      setLevel(n);
                      setIndex(0);
                    }}
                  />
                  {n}
                </label>
              ))}
            </div>
          </fieldset>
          <p className={styles.hint}>
            This example uses sample topics. Your own plan uses your subjects, study hours and exam dates.
          </p>
        </div>
        <div className={styles.result}>
          <div aria-live="polite" key={subject.id + windowId + level} className={styles.reveal}>
            <div className={styles.meta}>
              <span>
                <CalendarDays size={15} /> Exam in {subject.examInDays} days
              </span>
              <span>
                <Clock size={15} /> {windowId} · {slots.length} {slots.length === 1 ? 'session' : 'sessions'}
              </span>
            </div>
            <h3>{tier.focusTitle}</h3>
            <p>{tier.chapter}</p>
          </div>
          <div className={styles.sessions}>
            {slots.map((slot, i) => (
              <button
                key={slot.id}
                type="button"
                aria-pressed={index === i}
                aria-label={`Slot ${i + 1}, ${slot.topic}, ${slot.duration}, ${slot.tag}`}
                onClick={() => setIndex(i)}
              >
                <span className={styles.number}>0{i + 1}</span>
                <span>
                  <small>
                    {slot.time} · {slot.tag}
                  </small>
                  {slot.topic}
                </span>
                <span>{slot.duration}</span>
              </button>
            ))}
          </div>
          <details className={styles.details}>
            <summary>
              How to study this session <ChevronDown size={16} />
            </summary>
            <h4>
              {active.tag} · {active.duration} duration
            </h4>
            <p>{active.topic}</p>
            <h4>Why this topic?</h4>
            <p>{tier.whyRationale}</p>
            <h4>Learning goal</h4>
            <p>{tier.learningObjective}</p>
            <h4>Check your work</h4>
            <p>{tier.evidenceRequirement}</p>
            <h4>Ask your tutor</h4>
            <p>{tier.tutorPrompt}</p>
          </details>
          <Link href="/login?redirect=/timetable/generate" className={styles.primary}>
            Build My Study Plan <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const setTheme = useThemeStore((s) => s.setTheme);
  return (
    <main className={styles.main}>
      <div className={styles.cover} id="hero">
        <StudyLandscape />
        <div className={styles.objects}><StudyObjects /></div>
        <nav className={styles.nav} aria-label="Main navigation">
          <Link href="/" className={styles.brand}>
            <span>
              <BookOpen size={22} strokeWidth={2.2} />
            </span>{' '}
            AI Study Planner
          </Link>
          <div className={styles.links}>
            <a href="#preview">Try the planner</a>
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
          </div>
          <div className={styles.actions}>
            <button
              aria-label="Switch light or dark theme"
              className={styles.theme}
              onClick={() => setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark')}
            >
              <Moon size={19} />
              <Sun size={20} />
            </button>
            <Link href="/login" id="nav-signin">
              Sign in <ArrowUpRight size={17} />
            </Link>
          </div>
        </nav>
        <section className={styles.hero}>
          <div className={styles.kicker}>
            <Sparkles size={16} /> AI-powered study planner
          </div>
          <h1>
            Study smarter.
            <br />
            <em>Breathe easier.</em>
          </h1>
          <p>Turn your syllabus and exam dates into a daily study plan that fits your life.</p>
          <div className={styles.ctas}>
            <Link href="/login?mode=register" id="cta-login" onPointerMove={e=>{
              if (e.pointerType!=='mouse') return;
              const box=e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.translate=[(e.clientX-box.left-box.width/2)*.07+'px',(e.clientY-box.top-box.height/2)*.16+'px'].join(' ');
            }} onPointerLeave={e=>e.currentTarget.style.removeProperty('translate')} className={styles.primary}>
              Start planning free <ArrowRight size={18} />
            </Link>
            <a href="#demo" className={styles.secondary} onClick={() => window.dispatchEvent(new Event('planner:tour'))}>
              <Play size={15} fill="currentColor" /> Try a demo
            </a>
          </div>
        </section>
      </div>
      <div className={styles.body}>
        <PlannerTour />
        <StudyPreview />
        <section className={styles.section} id="features">
          <span className={styles.kicker}>How it works</span>
          <h2>From syllabus to revision</h2>
          <div className={styles.features}>
            {features.map(([Icon, title, desc], i) => (
              <article key={title}>
                <Icon size={25} />
                <h3>{title}</h3>
                <p>{desc}</p>
                <a className={styles.explore} href={'#demo-step-'+[1,0,2,4][i]} onClick={()=>window.dispatchEvent(
                  new CustomEvent('planner:tour',{detail:[1,0,2,4][i]}))}>
                  {['Try the schedule','Choose a topic','Take a quiz','See progress'][i]} <ArrowRight size={15}/>
                </a>
              </article>
            ))}
          </div>
        </section>
        <section id="pricing" className={styles.section}>
          <span className={styles.kicker}>Pricing</span>
          <h2>Choose your plan</h2>
          <div className={styles.pricing}>
            {PRICING_PLANS.map((plan) => (
              <article key={plan.id} data-featured={plan.isPopular}>
                <h3>{plan.name}</h3>
                <p>{plan.tagline}</p>
                <p>
                  <strong>{plan.price}</strong> {plan.period}
                </p>
                <Link
                  className={styles.primary}
                  href={plan.id === 'free' ? '/login?mode=register' : '/login?redirect=/subscription'}
                >
                  {plan.cta}
                </Link>
                <ul>
                  {plan.features
                    .filter((f) => f.included)
                    .map((f) => (
                      <li key={f.text}>
                        <Check size={16} />
                        {f.text}
                      </li>
                    ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
        <footer className={styles.footer}>
          <a href="#hero">AI Study Planner</a>
          <Link id="cta-dashboard" href="/dashboard">
            Dashboard <ArrowUpRight size={15} />
          </Link>
        </footer>
      </div>
    </main>
  );
}

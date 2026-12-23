'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  ChartColumn,
  ChevronRight,
  CircleUserRound,
  CreditCard,
  Files,
  LayoutGrid,
  ListOrdered,
  MessageCircle,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import styles from './WorkspaceNav.module.css';

const destinations = [
  { href: '/dashboard', name: 'Dashboard', icon: LayoutGrid, hints: 'home today' },
  { href: '/timetable', name: 'Timetable', icon: CalendarDays, hints: 'schedule calendar focus' },
  { href: '/chat', name: 'AI Tutor', icon: MessageCircle, hints: 'chat quiz help' },
  { href: '/materials', name: 'Materials', icon: Files, hints: 'notes pdf upload files' },
  { href: '/subjects', name: 'Subjects', icon: BookOpen, hints: 'courses marks' },
  { href: '/exams', name: 'Exams', icon: CalendarPlus, hints: 'test deadlines' },
  { href: '/study-together', name: 'Study Together', icon: Users, hints: 'rooms group' },
  { href: '/priority', name: 'Priority Ranking', icon: ListOrdered, hints: 'weak areas' },
  { href: '/performance', name: 'Performance', icon: ChartColumn, hints: 'analytics scores activity visits streak progress' },
  { href: '/settings', name: 'Settings', icon: CircleUserRound, hints: 'profile preferences' },
  { href: '/subscription', name: 'Subscription', icon: CreditCard, hints: 'billing plan' },
  { href: '/timetable/generate', name: 'Create timetable', icon: CalendarPlus, hints: 'new generate' },
];

export function WorkspacePath() {
  const path = usePathname();
  const current =
    destinations.find((d) => path === d.href) ?? destinations.find((d) => path.startsWith(d.href + '/'));
  return (
    <div className={styles.path}>
      <Link href="/dashboard">Workspace</Link>
      <ChevronRight size={14} />
      <b>{current?.name ?? 'Study planner'}</b>
    </div>
  );
}

export function PageSearch() {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [query, setQuery] = useState('');
  const matches = destinations.filter((d) =>
    (d.name + ' ' + d.hints).toLowerCase().includes(query.trim().toLowerCase()),
  );
  function open() {
    setQuery('');
    dialog.current?.showModal();
    field.current?.focus();
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else open();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <>
      <button
        type="button"
        className={styles.search}
        onClick={open}
        aria-label="Find a page"
        aria-haspopup="dialog"
      >
        <Search size={17} />
        <span>Jump to a page</span>
        <kbd>Ctrl K</kbd>
      </button>
      <dialog
        ref={dialog}
        aria-label="Find a page"
        className={styles.dialog}
        onKeyDown={event => {
          if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
          const links = Array.from(event.currentTarget.querySelectorAll('a'));
          if (!links.length) return;
          event.preventDefault();
          const index = links.findIndex(link => link === document.activeElement);
          const next = event.key === 'ArrowDown' ? index + 1 : index < 0 ? links.length - 1 : index - 1;
          (links[next] ?? field.current)?.focus();
        }}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (matches[0]) {
                dialog.current?.close();
                router.push(matches[0].href);
              }
            }}
          >
            <Search size={19} />
            <input
              ref={field}
              aria-label="Search pages"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a page or action…"
            />
            <button type="button" aria-label="Close search" onClick={() => dialog.current?.close()}>
              <X size={18} />
            </button>
          </form>
          <div className={styles.results}>
            {matches.map(({ href, name, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => dialog.current?.close()}>
                <Icon size={18} />
                {name}
                <ArrowUpRight size={15} />
              </Link>
            ))}
            {!matches.length && <p>No matching pages. Try “exams” or “notes”.</p>}
          </div>
        </div>
      </dialog>
    </>
  );
}

export function MobileNav() {
  const path = usePathname();
  const open = useUIStore((s) => s.setSidebarOpen);
  if (path.startsWith('/chat')) return null;
  return (
    <nav aria-label="Quick navigation" className={styles.dock}>
      {destinations.slice(0, 4).map(({ href, name, icon: Icon }) => (
        <Link href={href} key={href} aria-current={path.startsWith(href) ? 'page' : undefined}>
          <Icon size={20} />
          {name}
        </Link>
      ))}
      <button type="button" onClick={() => open(true)}>
        <ListOrdered size={20} />
        More
      </button>
    </nav>
  );
}

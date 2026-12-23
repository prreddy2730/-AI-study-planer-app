'use client';

// ── SKILLS APPLIED ────────────────────────────────────────────────────────────
// clean-code:    Meaningful names, small focused components, SRP, no side effects
// ui-ux-designer: Resizable width (200-340px), collapse/expand toggle (68px), tooltips, active indicator
// ai-engineer:   AI features surfaced in nav, Gemini branding badge

import { motion, useReducedMotion } from 'framer-motion';
import React, { useState, useEffect, useCallback, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import AvatarImage from '@/components/common/AvatarImage';
import { usePathname } from 'next/navigation';
import { useUIStore } from '@/stores/uiStore';
import { useAuthStore } from '@/stores/authStore';
import {
  LayoutDashboard, BookOpen, Calendar, FileText, CalendarDays,
  MessageSquare, BarChart2, Settings, X, Crown,
  Sparkles, LucideIcon, Users, SortDesc,
  PanelLeftClose, PanelLeftOpen, CreditCard, Compass,
  Timer, FileCheck2, CalendarCheck
} from 'lucide-react';

import styles from './Sidebar.module.css';

// ── Token-based nav item definitions ─────────────────────────────────────────
const NAV_SECTIONS = [
  {
    label: 'Plan & study',
    items: [
      { name: 'Dashboard',      href: '/dashboard',      icon: LayoutDashboard, aiPowered: false },
      { name: 'Subjects',       href: '/subjects',       icon: BookOpen,        aiPowered: false },
      { name: 'Timetable',      href: '/timetable',      icon: Calendar,        aiPowered: true  },
      { name: 'Exams',          href: '/exams',          icon: CalendarDays,        aiPowered: false },
      { name: 'Materials',      href: '/materials',      icon: FileText,        aiPowered: false },
      { name: 'Study Together', href: '/study-together', icon: Users,           aiPowered: true  },
    ],
  },
  {
    label: 'Learning tools',
    items: [
      { name: 'AI Tutor',         href: '/chat',            icon: MessageSquare,   aiPowered: true  },
      { name: 'Recommendations',  href: '/recommendations', icon: Compass,         aiPowered: true  },
      { name: 'Smart Focus',      href: '/focus',           icon: Timer,           aiPowered: false },
      { name: 'Mock Exams',       href: '/mock-exams',      icon: FileCheck2,      aiPowered: true  },
      { name: 'Calendar Sync',    href: '/calendar-sync',   icon: CalendarCheck,   aiPowered: false },
      { name: 'Priority Ranking', href: '/priority',        icon: SortDesc,        aiPowered: true  },
      { name: 'Performance',      href: '/performance',     icon: BarChart2,       aiPowered: true  },
    ],
  },
  {
    label: 'Account',
    items: [
      { name: 'Subscription',   href: '/subscription',   icon: CreditCard,      aiPowered: false },
      { name: 'Settings',       href: '/settings',       icon: Settings,        aiPowered: false },
    ],
  },
];

// ── NavLink Component ────────────────────────────────────────────────────────
interface NavLinkProps {
  name: string;
  href: string;
  icon: LucideIcon;
  aiPowered: boolean;
  isActive: boolean;
  isCollapsed: boolean;
  onNavigate: () => void;
}

function NavLink({ name, href, icon: Icon, aiPowered, isActive, isCollapsed, onNavigate }: NavLinkProps) {
  const reduced = useReducedMotion();
  return (
    <Link
      href={href}
      onClick={onNavigate}
      title={isCollapsed ? name : undefined}
      aria-label={name}
      aria-current={isActive ? 'page' : undefined}
      className={`${styles.navLink} ${isCollapsed ? styles.navLinkCollapsed : ''} ${isActive ? styles.navLinkActive : ''}`}
    >
      <Icon size={isCollapsed ? 18 : 17} className={styles.navIcon} />
      
      {!isCollapsed && (
        <>
          <span className={styles.navText}>
            {name}
          </span>
          {aiPowered && (
            <span className={styles.aiBadge}>
              <Sparkles size={8} />AI
            </span>
          )}
        </>
      )}

      {isCollapsed && aiPowered && (
        <span className={styles.aiDotCollapsed} title="AI Powered" />
      )}

      {isActive && (
        <motion.div aria-hidden layoutId={reduced ? undefined : 'planner-active-route'}
          transition={{type:'spring', stiffness:520, damping:35}} className={styles.selectedRoute} />
      )}
    </Link>
  );
}

// ── User Profile Footer ───────────────────────────────────────────────────────
function UserProfileFooter({ isCollapsed }: { isCollapsed: boolean }) {
  const user = useAuthStore((s) => s.user);
  const isPremium = useAuthStore((s) => s.isPremium);

  const initials = (user?.name || 'U')
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (isCollapsed) {
    return (
      <div className={`${styles.userProfile} ${styles.userProfileCollapsed}`}>
        <Link href="/settings" title={`Settings (${user?.name || 'Student'})`} className="flex items-center justify-center">
          {user?.photoUrl ? (
            <AvatarImage
              src={user.photoUrl}
              alt={user.name || 'User'}
              width={34}
              height={34}
              className={styles.avatarImg}
              fallback={<div className={styles.avatarFallback}>{initials}</div>}
            />
          ) : (
            <div className={styles.avatarFallback}>
              {initials}
            </div>
          )}
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.userProfile}>
      {user?.photoUrl ? (
        <AvatarImage
          src={user.photoUrl}
          alt={user.name || 'User'}
          width={34}
          height={34}
          className={styles.avatarImg}
          fallback={<div className={styles.avatarFallback}>{initials}</div>}
        />
      ) : (
        <div className={styles.avatarFallback}>
          {initials}
        </div>
      )}

      <div className={styles.userInfo}>
        <p className={styles.userName}>
          {user?.name || 'Student'}
        </p>
        <span className={`${styles.tierBadge} ${isPremium ? styles.tierPremium : styles.tierFree}`}>
          {isPremium ? <Crown size={10} /> : null}
          {isPremium ? 'Premium' : 'Free Plan'}
        </span>
      </div>

      <Link href="/settings" title="Settings" className={styles.settingsIconBtn}>
        <Settings size={15} />
      </Link>
    </div>
  );
}

// ── Main Sidebar component ───────────────────────────────────────────────────
const desktopQuery = '(min-width: 64rem)';

function watchDesktop(onChange: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

export function Sidebar() {
  const pathname = usePathname();
  const {
    isSidebarOpen,
    setSidebarOpen,
    isSidebarCollapsed: collapsedPreference,
    toggleSidebarCollapsed,
    sidebarWidth,
    setSidebarWidth,
    setMounted
  } = useUIStore();

  // A collapsed desktop rail should never turn the mobile drawer into an icon strip.
  const desktop = useSyncExternalStore(watchDesktop, () => window.matchMedia(desktopQuery).matches, () => false);
  const isSidebarCollapsed = desktop && collapsedPreference;
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMounted();
  }, [setMounted]);

  // Pointer drag resizing logic
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    setIsResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onPointerMove = (moveEvent: PointerEvent) => {
      const newWidth = Math.min(Math.max(moveEvent.clientX, 200), 340);
      setSidebarWidth(newWidth);
    };

    const onPointerUp = () => {
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  }, [setSidebarWidth]);

  const handleNavigate = () => setSidebarOpen(false);

  const isRouteActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  // Effective desktop width: when collapsed, fixed 68px; else sidebarWidth
  const currentWidthStyle = isSidebarCollapsed ? '68px' : `${sidebarWidth}px`;

  return (
    <>
      {/* Mobile Backdrop */}
      {isSidebarOpen && (
        <div
          role="presentation"
          aria-hidden="true"
          className={`${styles.backdrop} lg:hidden`}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Panel */}
      <aside
        ref={sidebarRef}
        role="navigation"
        aria-label="Main navigation"
        data-collapsed={isSidebarCollapsed}
        style={{
          ['--sidebar-width' as string]: currentWidthStyle,
        }}
        className={`${styles.sidebar} ${isSidebarOpen ? styles.sidebarOpen : styles.sidebarClosed} ${isResizing ? styles.sidebarResizing : ''}`}
      >
        {/* Logo Header */}
        <div className={`${styles.logoBox} ${isSidebarCollapsed ? styles.logoBoxCollapsed : ''}`}>
          {!isSidebarCollapsed && (
            <Link href="/dashboard" className={styles.logoLink}>
              <div className={styles.logoIconBox}>
                <BookOpen size={19} className={styles.logoIcon} />
              </div>
              <span className={styles.logoText}>AI Study Planner</span>
            </Link>
          )}

          <div className={styles.headerActions}>
            {/* Desktop Collapse / Expand Toggle */}
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              aria-expanded={!isSidebarCollapsed}
              title={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              aria-label={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              className={`${styles.toggleCollapseBtn} hidden lg:flex`}
            >
              {isSidebarCollapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={16} />}
            </button>

            {/* Mobile Close Button */}
            <button
              aria-label="Close navigation"
              className={`${styles.closeBtn} lg:hidden`}
              onClick={() => setSidebarOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Nav Sections */}
        <nav className={`${styles.navArea} ${isSidebarCollapsed ? styles.navAreaCollapsed : ''}`}>
          {NAV_SECTIONS.map((section) => (
            <div key={section.label} className={styles.navSection}>
              {!isSidebarCollapsed && (
                <p className={styles.navSectionLabel}>
                  {section.label}
                </p>
              )}
              <div className={styles.navItemList}>
                {section.items.map((item) => (
                  <NavLink
                    key={item.name}
                    {...item}
                    isActive={isRouteActive(item.href)}
                    isCollapsed={isSidebarCollapsed}
                    onNavigate={handleNavigate}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* User Profile Footer */}
        <UserProfileFooter isCollapsed={isSidebarCollapsed} />

        {/* Desktop Resize Handle (hidden when collapsed) */}
        {!isSidebarCollapsed && (
          <div
            className={`${styles.resizeHandle} ${isResizing ? styles.resizeHandleActive : ''}`}
            onPointerDown={handlePointerDown}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar width"
          />
        )}
      </aside>
    </>
  );
}


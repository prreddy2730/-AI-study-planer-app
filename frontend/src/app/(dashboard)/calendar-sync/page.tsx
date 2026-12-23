'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { calendarApi } from '@/api/features.api';
import { ENV } from '@/constants/config';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  CalendarSync,
  Copy,
  Check,
  Download,
  ExternalLink,
  Bell,
  Plus,
  Trash2,
  RefreshCw,
  Upload,
  Pencil,
  AlertTriangle,
} from 'lucide-react';

function toLocalDateTimeInputValue(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function CalendarSyncPage() {
  const qc = useQueryClient();
  const { data: syncInfo, isLoading, isError, error } = useQuery({
    queryKey: ['calendar-sync-info'],
    queryFn: calendarApi.getSyncInfo,
  });

  const [copiedFeed, setCopiedFeed] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [icsPaste, setIcsPaste] = useState('');
  const [importedEvents, setImportedEvents] = useState<Array<{ summary: string; start: string; end: string; conflict?: string }>>([]);
  const [importFeedback, setImportFeedback] = useState('');
  const [importing, setImporting] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState('');
  const [savingRem, setSavingRem] = useState(false);
  const [notifStatus, setNotifStatus] = useState('');
  const [actionError, setActionError] = useState('');
  const [editingRemId, setEditingRemId] = useState<string | null>(null);
  const [editRemTitle, setEditRemTitle] = useState('');
  const [editRemDate, setEditRemDate] = useState('');
  const firedRemindersRef = useRef<Set<string>>(new Set());

  const clientTz = useMemo(() => {
    try {
      return typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || '' : '';
    } catch {
      return '';
    }
  }, []);

  const isLocalBackend = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(ENV.BACKEND_URL);

  const fullFeedUrl = syncInfo
    ? `${ENV.BACKEND_URL}${syncInfo.feedPath}${clientTz ? `?tz=${encodeURIComponent(clientTz)}` : ''}`
    : '';
  const googleSubscribeUrl = fullFeedUrl
    ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(fullFeedUrl.replace(/^https?:\/\//i, 'webcal://'))}`
    : '#';

  // Live browser reminder checker while tab is open
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const reminders = syncInfo?.reminders ?? [];
    if (!reminders.length) return;

    const checkReminders = () => {
      if (Notification.permission !== 'granted') return;
      const now = Date.now();
      for (const r of reminders) {
        if (r.isEnabled === false || !r.remindAt) continue;
        const targetMs = new Date(r.remindAt).getTime();
        if (Number.isNaN(targetMs)) continue;
        const leadMs = (r.leadMinutes ?? 0) * 60000;
        const triggerMs = targetMs - leadMs;
        // Fire if due within the last 10 minutes and not yet fired in this session
        if (now >= triggerMs && now <= targetMs + 10 * 60000 && !firedRemindersRef.current.has(r.id)) {
          firedRemindersRef.current.add(r.id);
          new Notification(`Study Reminder: ${r.title}`, {
            body: `Scheduled for ${new Date(r.remindAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          });
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 20000);
    return () => window.clearInterval(timer);
  }, [syncInfo?.reminders]);

  const handleCopyFeed = async () => {
    if (!fullFeedUrl) return;
    setActionError('');
    try {
      await navigator.clipboard.writeText(fullFeedUrl);
      setCopiedFeed(true);
      setTimeout(() => setCopiedFeed(false), 2000);
    } catch {
      setActionError('Clipboard blocked by browser — please copy the feed URL from the input box.');
    }
  };

  const handleDownloadIcs = async () => {
    setActionError('');
    setDownloading(true);
    try {
      const blob = await calendarApi.exportIcsFile(clientTz || undefined);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'study-planner-live.ics';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to download .ics calendar file.');
    } finally {
      setDownloading(false);
    }
  };

  const handleRotate = async () => {
    setActionError('');
    setRotating(true);
    try {
      await calendarApi.rotateToken();
      await qc.invalidateQueries({ queryKey: ['calendar-sync-info'] });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to rotate feed token.');
    } finally {
      setRotating(false);
    }
  };

  const handleImportIcs = async (overrideText?: string) => {
    const content = (overrideText ?? icsPaste).trim();
    if (!content) {
      setImportFeedback('Paste .ics content or upload a .ics file first.');
      return;
    }
    setActionError('');
    setImportFeedback('');
    setImporting(true);
    try {
      const parsed = await calendarApi.importExternalIcs(content);
      setImportedEvents(parsed);
      if (parsed.length === 0) {
        setImportFeedback('No VEVENT entries were found in that .ics text.');
      } else {
        const conflictCount = parsed.filter((ev) => Boolean(ev.conflict)).length;
        setImportFeedback(
          conflictCount > 0
            ? `Detected ${parsed.length} event(s), including ${conflictCount} timetable conflict(s).`
            : `Detected ${parsed.length} external event(s) with no active timetable overlaps.`
        );
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to parse .ics calendar data.');
    } finally {
      setImporting(false);
    }
  };

  const handleIcsFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setIcsPaste(text);
      await handleImportIcs(text);
    } catch {
      setActionError('Could not read selected .ics file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remDate) {
      setActionError('Enter a reminder title and pick a date & time.');
      return;
    }
    const parsedDate = new Date(remDate);
    if (Number.isNaN(parsedDate.getTime())) {
      setActionError('Invalid reminder date/time.');
      return;
    }
    setActionError('');
    setSavingRem(true);
    try {
      await calendarApi.createReminder({
        title: remTitle.trim(),
        reminderType: 'CUSTOM',
        remindAt: parsedDate.toISOString(),
        leadMinutes: 15,
      });
      setRemTitle('');
      setRemDate('');
      await qc.invalidateQueries({ queryKey: ['calendar-sync-info'] });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save reminder.');
    } finally {
      setSavingRem(false);
    }
  };

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus('Browser notifications are not supported in this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('AI Study Planner', {
        body: 'Study & Exam reminders are now active in your browser!',
      });
      setNotifStatus('Browser notifications enabled — reminders will fire automatically while this tab stays open.');
    } else {
      setNotifStatus('Notification permission declined. Allow notifications in browser site settings.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/12 px-3 py-1 text-xs font-semibold text-primary mb-2">
          <CalendarSync size={13} />
          <span>2-Way Calendar Sync &amp; Study Reminders</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
          Google Calendar &amp; .ics Live Sync
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Subscribe your live study timetable &amp; exam alerts in Google Calendar, import external busy blocks, and manage reminders.
        </p>
      </div>

      {(isError || actionError) && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-500">
          <AlertTriangle size={15} className="shrink-0 mt-0.5" />
          <span>
            {actionError || (error instanceof Error ? error.message : 'Unable to load calendar sync data. Please ensure you are signed in.')}
          </span>
        </div>
      )}

      {/* Live Feed Card */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              Private Live .ics Subscription Feed
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Includes {syncInfo?.activeSlotsCount ?? 0} study blocks, {syncInfo?.upcomingExamsCount ?? 0} upcoming exams, and active reminders{clientTz ? ` (${clientTz})` : ''}.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={googleSubscribeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (!fullFeedUrl || isLocalBackend) {
                  e.preventDefault();
                  setActionError(
                    isLocalBackend
                      ? 'Google Calendar servers cannot subscribe to a localhost URL. Use "Download .ics" or "Quick Add to Google Calendar" below, or point NEXT_PUBLIC_BACKEND_URL to your Render backend.'
                      : 'Feed URL is still loading...'
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 no-underline"
            >
              <ExternalLink size={13} />
              <span>Subscribe in Google Calendar</span>
            </a>
            <a
              href="https://calendar.google.com/calendar/r/settings/addbyurl"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (fullFeedUrl && typeof navigator !== 'undefined' && navigator.clipboard) {
                  navigator.clipboard.writeText(fullFeedUrl).catch(() => {});
                  setCopiedFeed(true);
                  setTimeout(() => setCopiedFeed(false), 2500);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary/15 no-underline"
            >
              <Copy size={13} />
              <span>Add by URL in Google Cal</span>
            </a>
            <Button variant="outline" size="sm" loading={downloading} onClick={handleDownloadIcs}>
              <Download size={13} />
              <span>Download .ics</span>
            </Button>
          </div>
        </div>

        {isLocalBackend && (
          <p className="text-[11px] text-amber-500">
            Running against localhost: Google Calendar URL subscription requires a public HTTPS backend, whereas &quot;Download .ics&quot; and &quot;Quick Add&quot; work immediately.
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            readOnly
            value={isLoading ? 'Loading feed URL...' : fullFeedUrl}
            aria-label="Calendar feed URL"
            className="flex-1 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-xs text-foreground font-mono"
          />
          <Button variant="outline" size="sm" onClick={handleCopyFeed}>
            {copiedFeed ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
            <span>{copiedFeed ? 'Copied' : 'Copy Feed URL'}</span>
          </Button>
          <Button variant="outline" size="sm" loading={rotating} onClick={handleRotate}>
            <RefreshCw size={14} />
            <span>Rotate Token</span>
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1-Click Google Calendar Events */}
        <Card className="p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-foreground">
            Quick Add to Google Calendar
          </h2>
          {!syncInfo?.upcomingGoogleEvents?.length ? (
            <p className="text-xs text-muted-foreground">
              Generate a timetable or add upcoming exams to see 1-click Google Calendar event buttons here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {syncInfo.upcomingGoogleEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground truncate">{ev.title}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {ev.type} • {ev.startLabel}
                    </div>
                  </div>
                  <a
                    href={ev.googleCalendarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1.5 text-[11px] font-semibold text-primary hover:bg-primary/20 no-underline"
                  >
                    + Google Cal
                  </a>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Study Reminders */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-foreground flex items-center gap-2">
              <Bell size={17} className="text-primary" />
              <span>Study Reminders</span>
            </h2>
            <Button variant="outline" size="sm" onClick={handleEnableBrowserAlerts}>
              Enable Alerts
            </Button>
          </div>
          {notifStatus && <p className="text-xs text-primary font-medium">{notifStatus}</p>}

          <form onSubmit={handleCreateReminder} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              placeholder="Reminder title (e.g., Revise Trees)"
              className="flex-1 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-xs text-foreground"
            />
            <input
              type="datetime-local"
              value={remDate}
              onChange={(e) => setRemDate(e.target.value)}
              aria-label="Reminder date and time"
              className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-xs text-foreground"
            />
            <Button type="submit" size="sm" loading={savingRem}>
              <Plus size={14} />
              <span>Add</span>
            </Button>
          </form>

          <div className="space-y-2">
            {(syncInfo?.reminders ?? []).map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-xs space-y-2"
              >
                {editingRemId === r.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editRemTitle}
                      onChange={(e) => setEditRemTitle(e.target.value)}
                      aria-label="Edit reminder title"
                      className="flex-1 min-w-[140px] rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2.5 py-1 text-xs text-foreground"
                    />
                    <input
                      type="datetime-local"
                      value={editRemDate}
                      onChange={(e) => setEditRemDate(e.target.value)}
                      aria-label="Edit reminder time"
                      className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2 py-1 text-xs text-foreground"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!editRemTitle.trim()) return;
                        setActionError('');
                        try {
                          await calendarApi.updateReminder(r.id, {
                            title: editRemTitle.trim(),
                            remindAt: editRemDate ? new Date(editRemDate).toISOString() : undefined,
                          });
                          setEditingRemId(null);
                          await qc.invalidateQueries({ queryKey: ['calendar-sync-info'] });
                        } catch (err) {
                          setActionError(err instanceof Error ? err.message : 'Failed to update reminder.');
                        }
                      }}
                      className="rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingRemId(null)}
                      className="rounded-lg border border-[var(--glass-border)] px-2.5 py-1 text-xs text-muted-foreground cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className={`font-semibold truncate ${r.isEnabled === false ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                        {r.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {new Date(r.remindAt).toLocaleString()} {r.isEnabled === false ? '• Paused' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          setActionError('');
                          try {
                            await calendarApi.updateReminder(r.id, { isEnabled: r.isEnabled === false });
                            await qc.invalidateQueries({ queryKey: ['calendar-sync-info'] });
                          } catch (err) {
                            setActionError(err instanceof Error ? err.message : 'Failed to toggle reminder.');
                          }
                        }}
                        className="rounded-md border border-[var(--glass-border)] px-2 py-0.5 text-[10px] font-semibold text-foreground hover:bg-primary/10 cursor-pointer"
                      >
                        {r.isEnabled === false ? 'Enable' : 'Pause'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRemId(r.id);
                          setEditRemTitle(r.title);
                          setEditRemDate(toLocalDateTimeInputValue(r.remindAt));
                        }}
                        aria-label={`Edit reminder ${r.title}`}
                        className="text-muted-foreground hover:text-primary p-1 cursor-pointer"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setActionError('');
                          try {
                            await calendarApi.deleteReminder(r.id);
                            await qc.invalidateQueries({ queryKey: ['calendar-sync-info'] });
                          } catch (err) {
                            setActionError(err instanceof Error ? err.message : 'Failed to delete reminder.');
                          }
                        }}
                        aria-label="Delete reminder"
                        className="text-muted-foreground hover:text-red-500 p-1 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 2-Way Inbound .ics Busy Event Checker */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Upload size={16} className="text-primary" />
            <h2 className="font-display text-base font-semibold text-foreground">
              Import Google Calendar .ics (2-Way Busy Check)
            </h2>
          </div>
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-primary/10 cursor-pointer">
            <Upload size={13} />
            <span>Upload .ics File</span>
            <input
              type="file"
              accept=".ics,.ical,text/calendar"
              onChange={handleIcsFileUpload}
              className="hidden"
            />
          </label>
        </div>
        <textarea
          rows={3}
          value={icsPaste}
          onChange={(e) => setIcsPaste(e.target.value)}
          placeholder="Paste .ics content exported from Google Calendar (or upload a .ics file above) to detect busy blocks & timetable overlaps..."
          className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3 text-xs text-foreground font-mono"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" loading={importing} onClick={() => handleImportIcs()}>
            Parse External Calendar Events
          </Button>
          {importFeedback && (
            <span className="text-xs font-semibold text-primary">
              {importFeedback}
            </span>
          )}
        </div>
        {importedEvents.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2">
            {importedEvents.map((ev, i) => (
              <div
                key={i}
                className={`rounded-lg border p-2.5 text-xs ${
                  ev.conflict
                    ? 'border-amber-500/45 bg-amber-500/10'
                    : 'border-[var(--glass-border)] bg-[var(--glass-bg-subtle)]'
                }`}
              >
                <div className="font-semibold text-foreground truncate">{ev.summary}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {ev.start}{ev.end ? ` → ${ev.end}` : ''}
                </div>
                {ev.conflict && (
                  <div className="text-[11px] font-semibold text-amber-500 mt-1">
                    {ev.conflict}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

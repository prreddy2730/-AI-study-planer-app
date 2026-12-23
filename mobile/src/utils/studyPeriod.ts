/**
 * Canonical daily study window & time range utility — mirrors
 * backend StudyTimeWindow.java and Web frontend studyPeriodUtils.ts.
 */
export const WINDOW_START_TIMES: Record<string, string> = {
  MORNING: '06:00',
  AFTERNOON: '12:00',
  EVENING: '17:00',
  LATE_NIGHT: '21:00',
};

export const WINDOW_START_LABELS: Record<string, string> = {
  MORNING: '6:00 AM',
  AFTERNOON: '12:00 PM',
  EVENING: '5:00 PM',
  LATE_NIGHT: '9:00 PM',
};

export const ENUM_TO_LABEL: Record<string, string> = {...WINDOW_START_LABELS};

export const LABEL_TO_ENUM: Record<string, string> = Object.fromEntries(
  Object.entries(WINDOW_START_LABELS).map(([k, v]) => [v, k]),
);

function parseHHmm(hhmm: string): {hours: number; minutes: number} {
  const parts = (hhmm ?? '').split(':');
  const h = parseInt(parts[0] ?? '0', 10);
  const m = parseInt(parts[1] ?? '0', 10);
  return {
    hours: Number.isFinite(h) ? h : 0,
    minutes: Number.isFinite(m) ? m : 0,
  };
}

export function formatClockHHmm(hhmm: string): string {
  const {hours, minutes} = parseHHmm(hhmm);
  const period = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${String(minutes).padStart(2, '0')} ${period}`;
}

export interface StudyPeriodInfo {
  startHHmm: string;
  endHHmm: string;
  startFormatted: string;
  endFormatted: string;
  label: string;
  crossesMidnight: boolean;
}

export function calcStudyPeriod(
  preferredStudyTimeEnum?: string | null,
  availableHoursPerDay?: number | null,
): StudyPeriodInfo {
  const key = (preferredStudyTimeEnum || 'EVENING').toUpperCase();
  const startHHmm = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(key)
    ? key
    : WINDOW_START_TIMES[key] || WINDOW_START_TIMES.EVENING;
  const hours = availableHoursPerDay && availableHoursPerDay > 0 ? availableHoursPerDay : 2;
  const {hours: sh, minutes: sm} = parseHHmm(startHHmm);
  const totalMinutes = sh * 60 + sm + Math.round(hours * 60);
  const endH = Math.floor(totalMinutes / 60);
  const endM = totalMinutes % 60;
  const crossesMidnight = endH >= 24;
  const clampedH = crossesMidnight ? endH - 24 : endH;
  const endHHmm = `${String(clampedH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
  const startFormatted = formatClockHHmm(startHHmm);
  const endFormatted = formatClockHHmm(endHHmm);

  return {
    startHHmm,
    endHHmm,
    startFormatted,
    endFormatted,
    label: `${startFormatted} – ${endFormatted}`,
    crossesMidnight,
  };
}

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const getISTDate = (date: Date | string = new Date()): Date => {
  const source = typeof date === 'string' ? new Date(date) : date;
  const utcMs = source.getTime() + source.getTimezoneOffset() * 60000;
  return new Date(utcMs + IST_OFFSET_MS);
};

export const pad2 = (n: number): string => String(n).padStart(2, '0');

export const toYMD = (date: Date): string =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

export const toISTYMD = (date: Date | string = new Date()): string => {
  const ist = getISTDate(date);
  return toYMD(ist);
};

export const getTodayISTKey = (): string => toISTYMD(new Date());

export const formatDMY = (dateInput: Date | string): string => {
  if (!dateInput) return '';
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
};

export const formatISTDMY = (dateInput: Date | string): string => {
  if (!dateInput) return '';
  const d = getISTDate(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
};

export const convertDMYToYMD = (dmy: string): string => {
  if (!dmy) return '';
  const parts = dmy.trim().split('/');
  if (parts.length !== 3) return '';
  const [dd, mm, yyyy] = parts;
  if (dd.length !== 2 || mm.length !== 2 || yyyy.length !== 4) return '';
  return `${yyyy}-${mm}-${dd}`;
};

export const parseDMY = (dmy: string): Date | null => {
  const ymd = convertDMYToYMD(dmy);
  if (!ymd) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  if (
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return null;
  }
  return parsed;
};

export const calcTotalDays = (startYMD: string, endYMD: string): number => {
  if (!startYMD || !endYMD) return 0;
  const s = new Date(`${startYMD}T00:00:00`);
  const e = new Date(`${endYMD}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  return Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
};

export const formatTime12h = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = getISTDate(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const rawHours = d.getHours();
  const minutes = pad2(d.getMinutes());
  const ampm = rawHours >= 12 ? 'PM' : 'AM';
  const hours12 = rawHours % 12 || 12;
  return `${pad2(hours12)}:${minutes} ${ampm}`;
};

export const formatTimeShortLower = (iso?: string | null): string => {
  if (!iso) return '–';
  const d = getISTDate(iso);
  if (Number.isNaN(d.getTime())) return '–';
  const rawHours = d.getHours();
  const minutes = pad2(d.getMinutes());
  const ampm = rawHours >= 12 ? 'pm' : 'am';
  const hours12 = rawHours % 12 || 12;
  return `${hours12}:${minutes} ${ampm}`;
};

export const formatHeroDate = (date: Date): string => {
  const d = getISTDate(date);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const formatFullHeaderDate = (date: Date): string => {
  const d = getISTDate(date);
  const day = d.getDate();
  const suffix =
    day % 10 === 1 && day !== 11
      ? 'st'
      : day % 10 === 2 && day !== 12
        ? 'nd'
        : day % 10 === 3 && day !== 13
          ? 'rd'
          : 'th';
  return `${WEEKDAYS[d.getDay()]}, ${day}${suffix} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const getMonthCalendarCells = (year: number, monthIndex: number): (string | null)[] => {
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const leadingEmpty = Array<string | null>(firstDay.getDay()).fill(null);
  const dayKeys = Array.from({ length: daysInMonth }, (_, idx) =>
    `${year}-${pad2(monthIndex + 1)}-${pad2(idx + 1)}`,
  );
  return [...leadingEmpty, ...dayKeys];
};

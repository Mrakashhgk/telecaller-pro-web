export function todayISO() {
  const d = new Date();
  return toISODate(d);
}

export function toISODate(dateObj) {
  if (!dateObj) return '';
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(days, baseDate = new Date()) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + Number(days));
  return toISODate(d);
}

export function getUpcomingSundayISO(offsetWeeks = 0) {
  const d = new Date();
  const day = d.getDay();
  const diff = (7 - day) % 7 + offsetWeeks * 7;
  d.setDate(d.getDate() + diff);
  return toISODate(d);
}

export function isSundayDate(isoStr) {
  if (!isoStr) return false;
  const d = new Date(`${isoStr}T00:00:00`);
  return !Number.isNaN(d.getTime()) && d.getDay() === 0;
}

export function isOverdue(isoStr) {
  if (!isoStr) return false;
  return isoStr < todayISO();
}

export function formatDisplayDate(isoStr) {
  if (!isoStr) return '-';
  const parts = isoStr.split('-');
  if (parts.length !== 3) return isoStr;
  return `${parts[2]}/${parts[1]}/${parts[0].slice(2)}`;
}

export function parseSmartDate(raw) {
  if (!raw) return '';
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const slash = str.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (slash) {
    const day = slash[1].padStart(2, '0');
    const mon = slash[2].padStart(2, '0');
    const yr = slash[3].length === 2 ? `20${slash[3]}` : slash[3];
    return `${yr}-${mon}-${day}`;
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? '' : toISODate(parsed);
}

export const QUICK_DATE_PRESETS = [
  { id: 'qd_today', label: 'Today', labelHindi: 'आज', getDate: () => todayISO() },
  { id: 'qd_tom', label: 'Tomorrow', labelHindi: 'कल', getDate: () => addDaysISO(1) },
  { id: 'qd_2d', label: '+2 Days', labelHindi: '2 दिन बाद', getDate: () => addDaysISO(2) },
  { id: 'qd_3d', label: '+3 Days', labelHindi: '3 दिन बाद', getDate: () => addDaysISO(3) },
  { id: 'qd_5d', label: '+5 Days', labelHindi: '5 दिन बाद', getDate: () => addDaysISO(5) },
  { id: 'qd_7d', label: '+1 Week', labelHindi: '1 हफ़्ता', getDate: () => addDaysISO(7) },
  { id: 'qd_10d', label: '+10 Days', labelHindi: '10 दिन', getDate: () => addDaysISO(10) },
  { id: 'qd_15d', label: '+15 Days', labelHindi: '15 दिन', getDate: () => addDaysISO(15) },
  { id: 'qd_30d', label: '+1 Month', labelHindi: '1 महीना', getDate: () => addDaysISO(30) },
  { id: 'qd_sun', label: 'This Sunday', labelHindi: 'इस रविवार', getDate: () => getUpcomingSundayISO(0) },
  { id: 'qd_nsun', label: 'Next Sunday', labelHindi: 'अगला रविवार', getDate: () => getUpcomingSundayISO(1) },
  { id: 'qd_sat', label: 'Saturday', labelHindi: 'शनिवार', getDate: () => {
    const d = new Date();
    const diff = (6 - d.getDay() + 7) % 7 || 7;
    return addDaysISO(diff);
  }},
  { id: 'qd_mon', label: 'Monday', labelHindi: 'सोमवार', getDate: () => {
    const d = new Date();
    const diff = (1 - d.getDay() + 7) % 7 || 7;
    return addDaysISO(diff);
  }}
];

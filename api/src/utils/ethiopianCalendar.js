const ETHIOPIAN_MONTHS = [
  'Meskerem',
  'Tikimt',
  'Hidar',
  'Tahsas',
  'Tir',
  'Yekatit',
  'Megabit',
  'Miazia',
  'Ginbot',
  'Sene',
  'Hamle',
  'Nehase',
  'Pagume',
];

function gregorianToJdn(year, month, day) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/**
 * Convert a Gregorian Date into Ethiopian Calendar { year, month, day, monthName, formatted }.
 * Uses standard JDN conversion anchored at Ethiopian epoch JDN 1724220.5.
 */
function toEthiopianDate(inputDate) {
  const date = new Date(inputDate);
  if (Number.isNaN(date.getTime())) return null;

  const gYear = date.getUTCFullYear();
  const gMonth = date.getUTCMonth() + 1;
  const gDay = date.getUTCDate();

  const jdn = gregorianToJdn(gYear, gMonth, gDay);
  const era = 1724221;
  const r = (jdn - era) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);

  const year = 4 * Math.floor((jdn - era) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  const monthName = ETHIOPIAN_MONTHS[month - 1] || `Month ${month}`;

  return {
    year,
    month,
    day,
    monthName,
    formatted: `${day} ${monthName} ${year} E.C.`,
    isoLike: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  };
}

function formatDualDate(inputDate) {
  const date = new Date(inputDate);
  if (Number.isNaN(date.getTime())) return { gregorian: '', ethiopian: '' };
  const eth = toEthiopianDate(date);
  return {
    gregorian: date.toISOString().slice(0, 10),
    ethiopian: eth ? eth.formatted : '',
  };
}

/**
 * Calculate Probation End Date: hireDate + 60 working days (6-day Mon-Sat hotel workweek).
 */
function calculateProbationEndDate(hireDate, workingDays = 60) {
  const d = new Date(hireDate);
  if (Number.isNaN(d.getTime())) return null;
  let counted = 0;
  while (counted < workingDays) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0) {
      counted++;
    }
  }
  return d;
}

/**
 * Count working days (Mon-Sat, excluding Sunday rest days) inclusive of start & end dates.
 */
function countWorkingDays(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;

  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const endUtc = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  let days = 0;
  while (cursor <= endUtc) {
    if (cursor.getUTCDay() !== 0) {
      days++;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

function countConsecutiveDays(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  const sUtc = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const eUtc = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  return Math.floor((eUtc - sUtc) / 86400000) + 1;
}

module.exports = {
  ETHIOPIAN_MONTHS,
  toEthiopianDate,
  formatDualDate,
  calculateProbationEndDate,
  countWorkingDays,
  countConsecutiveDays,
};

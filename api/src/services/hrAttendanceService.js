const { roundCurrency } = require('../utils/pricing');

// Labour Proclamation No. 1156/2019 Statutory Overtime Multipliers
const OT_MULTIPLIERS = {
  DAY_OT: 1.5, // 06:00 - 22:00
  NIGHT_OT: 1.75, // 22:00 - 06:00
  REST_DAY: 2.0, // Weekly rest day
  PUBLIC_HOLIDAY: 2.5, // Public holiday
};

const DAILY_NORMAL_HOURS = 8;
const WEEKLY_NORMAL_HOURS = 48;
const MAX_DAILY_OT_HOURS = 4;
const MAX_WEEKLY_OT_HOURS = 12;

/**
 * Check if a UTC/local Date timestamp falls in Day window (06:00 - 22:00 EAT/local)
 * Uses UTC+3 (East Africa Time / Addis Ababa) if timezone offset isn't explicit.
 */
function isDaytimeEatHour(date) {
  const eatHour = (date.getUTCHours() + 3) % 24;
  return eatHour >= 6 && eatHour < 22;
}

/**
 * Classify clock-in -> clock-out duration into regular hours and Ethiopian statutory overtime tiers.
 * Steps in 5-minute increments for accurate midnight-crossing day/night OT splitting.
 */
function classifyAttendanceHours({
  clockInAt,
  clockOutAt,
  isWeeklyRestDay = false,
  isPublicHoliday = false,
  existingWeeklyOtHours = 0,
}) {
  const start = new Date(clockInAt);
  const end = new Date(clockOutAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return {
      totalHours: 0,
      regularHours: 0,
      dayOvertimeHours: 0,
      nightOvertimeHours: 0,
      restDayHours: 0,
      holidayHours: 0,
      excessDailyOtFlag: false,
      excessWeeklyOtFlag: false,
    };
  }

  const totalMinutes = Math.round((end.getTime() - start.getTime()) / 60000);
  const totalHours = roundCurrency(totalMinutes / 60);

  if (isPublicHoliday) {
    const excessDailyOtFlag = totalHours > MAX_DAILY_OT_HOURS + DAILY_NORMAL_HOURS;
    return {
      totalHours,
      regularHours: 0,
      dayOvertimeHours: 0,
      nightOvertimeHours: 0,
      restDayHours: 0,
      holidayHours: totalHours,
      excessDailyOtFlag,
      excessWeeklyOtFlag: false,
    };
  }

  if (isWeeklyRestDay) {
    const excessDailyOtFlag = totalHours > MAX_DAILY_OT_HOURS + DAILY_NORMAL_HOURS;
    return {
      totalHours,
      regularHours: 0,
      dayOvertimeHours: 0,
      nightOvertimeHours: 0,
      restDayHours: totalHours,
      holidayHours: 0,
      excessDailyOtFlag,
      excessWeeklyOtFlag: false,
    };
  }

  // Normal working day: first 8 hours (480 mins) are regularHours; excess split into Day (06-22) & Night (22-06)
  const regularMinutes = Math.min(DAILY_NORMAL_HOURS * 60, totalMinutes);
  let dayOtMinutes = 0;
  let nightOtMinutes = 0;

  const stepMinutes = 5;
  for (let offset = regularMinutes; offset < totalMinutes; offset += stepMinutes) {
    const slice = Math.min(stepMinutes, totalMinutes - offset);
    const sampleTime = new Date(start.getTime() + (offset + slice / 2) * 60000);
    if (isDaytimeEatHour(sampleTime)) {
      dayOtMinutes += slice;
    } else {
      nightOtMinutes += slice;
    }
  }

  const regularHours = roundCurrency(regularMinutes / 60);
  const dayOvertimeHours = roundCurrency(dayOtMinutes / 60);
  const nightOvertimeHours = roundCurrency(nightOtMinutes / 60);
  const shiftOtHours = roundCurrency(dayOvertimeHours + nightOvertimeHours);

  const excessDailyOtFlag = shiftOtHours > MAX_DAILY_OT_HOURS;
  const excessWeeklyOtFlag = Number(existingWeeklyOtHours || 0) + shiftOtHours > MAX_WEEKLY_OT_HOURS;

  return {
    totalHours,
    regularHours,
    dayOvertimeHours,
    nightOvertimeHours,
    restDayHours: 0,
    holidayHours: 0,
    excessDailyOtFlag,
    excessWeeklyOtFlag,
  };
}

/**
 * Compute statutory overtime pay in ETB using hourly rate = basic_salary / monthlyWorkingHours (default 192).
 */
function computeOvertimePay({
  basicSalary,
  monthlyWorkingHours = 192,
  dayOvertimeHours = 0,
  nightOvertimeHours = 0,
  restDayHours = 0,
  holidayHours = 0,
}) {
  const safeHours = monthlyWorkingHours > 0 ? monthlyWorkingHours : 192;
  const hourlyRate = Number(basicSalary || 0) / safeHours;
  const dayPay = hourlyRate * OT_MULTIPLIERS.DAY_OT * Number(dayOvertimeHours || 0);
  const nightPay = hourlyRate * OT_MULTIPLIERS.NIGHT_OT * Number(nightOvertimeHours || 0);
  const restPay = hourlyRate * OT_MULTIPLIERS.REST_DAY * Number(restDayHours || 0);
  const holidayPay = hourlyRate * OT_MULTIPLIERS.PUBLIC_HOLIDAY * Number(holidayHours || 0);

  return {
    hourlyRate: roundCurrency(hourlyRate),
    dayOtPay: roundCurrency(dayPay),
    nightOtPay: roundCurrency(nightPay),
    restDayPay: roundCurrency(restPay),
    holidayPay: roundCurrency(holidayPay),
    totalOvertimePay: roundCurrency(dayPay + nightPay + restPay + holidayPay),
  };
}

module.exports = {
  OT_MULTIPLIERS,
  DAILY_NORMAL_HOURS,
  WEEKLY_NORMAL_HOURS,
  MAX_DAILY_OT_HOURS,
  MAX_WEEKLY_OT_HOURS,
  classifyAttendanceHours,
  computeOvertimePay,
};

const ApiError = require('../utils/ApiError');
const { countWorkingDays, countConsecutiveDays } = require('../utils/ethiopianCalendar');

/**
 * Labour Proclamation No. 1156/2019 Annual Leave Accrual:
 * - 16 working days for year 1 of service
 * - +1 working day for every 2 additional years of service
 */
function calculateAnnualLeaveEntitlement(hireDate, referenceYear = new Date().getUTCFullYear()) {
  const hire = new Date(hireDate);
  if (Number.isNaN(hire.getTime())) return 16;
  const yearsOfService = Math.max(1, referenceYear - hire.getUTCFullYear());
  if (yearsOfService <= 1) return 16;
  return 16 + Math.floor((yearsOfService - 1) / 2);
}

/**
 * Determine Statutory Sick Leave pay percentage under Labour Proclamation No. 1156/2019 (Art. 85-86):
 * Up to 6 months (180 days) within any rolling 12-month period:
 * - Days 1–30: 100% pay
 * - Days 31–90: 50% pay
 * - Days 91–180: 0% pay (unpaid)
 */
function calculateSickLeaveTier(priorUsedDays12m, requestedDays) {
  const used = Math.max(0, Number(priorUsedDays12m || 0));
  const req = Math.max(1, Number(requestedDays || 1));

  if (used + req > 180) {
    throw new ApiError(
      400,
      `Sick leave exceeds statutory 180-day limit per 12-month rolling period (already used: ${used} days)`
    );
  }

  let paid100 = 0;
  let paid50 = 0;
  let paid0 = 0;

  for (let d = used + 1; d <= used + req; d++) {
    if (d <= 30) paid100++;
    else if (d <= 90) paid50++;
    else paid0++;
  }

  const effectivePayPercentage = Math.round(((paid100 * 100 + paid50 * 50) / req));
  return {
    paid100Days: paid100,
    paid50Days: paid50,
    unpaidDays: paid0,
    payPercentage: effectivePayPercentage,
  };
}

/**
 * Evaluate statutory duration and pay tier for any requested Ethiopian leave type.
 */
function evaluateLeavePolicy({
  leaveType,
  startDate,
  endDate,
  annualRemainingDays = 16,
  sickDaysUsed12m = 0,
}) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    throw new ApiError(400, 'End date must be on or after start date');
  }

  const workingDays = countWorkingDays(start, end);
  const consecutiveDays = countConsecutiveDays(start, end);

  switch (leaveType) {
    case 'ANNUAL': {
      if (workingDays < 1) throw new ApiError(400, 'Annual leave requires at least 1 working day');
      if (workingDays > Number(annualRemainingDays)) {
        throw new ApiError(
          400,
          `Requested ${workingDays} working days exceeds remaining annual leave balance (${annualRemainingDays} days)`
        );
      }
      return { daysCount: workingDays, payPercentage: 100 };
    }

    case 'SICK': {
      if (consecutiveDays < 1) throw new ApiError(400, 'Sick leave requires at least 1 day');
      const tier = calculateSickLeaveTier(sickDaysUsed12m, consecutiveDays);
      return { daysCount: consecutiveDays, payPercentage: tier.payPercentage, sickTier: tier };
    }

    case 'MATERNITY': {
      // 120 consecutive days (30 prenatal + 90 postnatal) at 100% pay
      if (consecutiveDays > 120) {
        throw new ApiError(400, 'Statutory Maternity Leave cannot exceed 120 consecutive days per request');
      }
      return { daysCount: consecutiveDays, payPercentage: 100 };
    }

    case 'PATERNITY': {
      // 3 consecutive days at 100% pay
      if (consecutiveDays > 3) {
        throw new ApiError(400, 'Statutory Paternity Leave is capped at 3 consecutive days');
      }
      return { daysCount: consecutiveDays, payPercentage: 100 };
    }

    case 'MARRIAGE':
    case 'BEREAVEMENT': {
      if (workingDays > 3) {
        throw new ApiError(400, `Statutory ${leaveType.toLowerCase()} leave is 3 working days`);
      }
      return { daysCount: Math.max(1, workingDays), payPercentage: 100 };
    }

    case 'UNPAID': {
      return { daysCount: Math.max(1, workingDays), payPercentage: 0 };
    }

    default:
      throw new ApiError(400, `Unsupported leave type: ${leaveType}`);
  }
}

module.exports = {
  calculateAnnualLeaveEntitlement,
  calculateSickLeaveTier,
  evaluateLeavePolicy,
};

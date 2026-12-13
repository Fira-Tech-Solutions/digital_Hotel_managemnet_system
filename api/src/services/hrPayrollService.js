const prisma = require('../utils/prisma');
const { roundCurrency } = require('../utils/pricing');
const { computeOvertimePay } = require('./hrAttendanceService');

/**
 * Ethiopian Income Tax (Amendment) Proclamation No. 1395/2025 Monthly PAYE Schedule:
 * - Up to 2,000 ETB:         0%  (deduction: 0)
 * - 2,000.01 – 4,000 ETB:   15%  (deduction: 300)
 * - 4,000.01 – 7,000 ETB:   20%  (deduction: 500)
 * - 7,000.01 – 10,000 ETB:  25%  (deduction: 850)
 * - 10,000.01 – 14,000 ETB: 30%  (deduction: 1,350)
 * - Over 14,000 ETB:        35%  (deduction: 2,050)
 */
const ETHIOPIAN_PAYE_BRACKETS = [
  { upTo: 2000, rate: 0.0, deduction: 0 },
  { upTo: 4000, rate: 0.15, deduction: 300 },
  { upTo: 7000, rate: 0.20, deduction: 500 },
  { upTo: 10000, rate: 0.25, deduction: 850 },
  { upTo: 14000, rate: 0.30, deduction: 1350 },
  { upTo: Infinity, rate: 0.35, deduction: 2050 },
];

function calculateEthiopianPaye(taxableIncome) {
  const income = Math.max(0, Number(taxableIncome || 0));
  const bracket = ETHIOPIAN_PAYE_BRACKETS.find((b) => income <= b.upTo) ||
    ETHIOPIAN_PAYE_BRACKETS[ETHIOPIAN_PAYE_BRACKETS.length - 1];
  const tax = Math.max(0, income * bracket.rate - bracket.deduction);
  return roundCurrency(tax);
}

/**
 * Pension Proclamation No. 1268/2022:
 * - Permanent / indefinite employees: 7% employee + 11% employer of basic_salary
 * - Fixed-term contracts >= 45 days are also pensionable in Ethiopia unless seasonal casual (<45 days)
 */
function calculatePensionContributions(basicSalary, contractType = 'INDEFINITE') {
  if (contractType === 'SEASONAL') {
    return { employeePension7Pct: 0, employerPension11Pct: 0 };
  }
  const base = Math.max(0, Number(basicSalary || 0));
  return {
    employeePension7Pct: roundCurrency(base * 0.07),
    employerPension11Pct: roundCurrency(base * 0.11),
  };
}

/**
 * Aggregate the 10% Service Charge Pool across finalized paid POS Dining Orders and Hotel Bookings
 * within the specified [periodStart, periodEnd] window.
 */
async function getPeriodServiceChargePool(hotelId, periodStart, periodEnd) {
  const [ordersAgg, bookingsAgg] = await Promise.all([
    prisma.order.aggregate({
      where: {
        hotelId,
        paymentStatus: 'COMPLETED',
        createdAt: { gte: periodStart, lte: periodEnd },
      },
      _sum: { serviceCharge: true },
    }),
    prisma.booking.aggregate({
      where: {
        hotelId,
        paymentStatus: 'COMPLETED',
        status: { in: ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'] },
        createdAt: { gte: periodStart, lte: periodEnd },
      },
      _sum: { serviceCharge: true },
    }),
  ]);

  const posPool = Number(ordersAgg._sum.serviceCharge || 0);
  const bookingPool = Number(bookingsAgg._sum.serviceCharge || 0);
  return {
    posServiceChargePool: roundCurrency(posPool),
    bookingServiceChargePool: roundCurrency(bookingPool),
    totalServiceChargePool: roundCurrency(posPool + bookingPool),
  };
}

/**
 * Compute an individual employee's monthly Ethiopian payslip.
 */
function computeEmployeePayslip({
  employee,
  hotel = {},
  attendanceLogs = [],
  serviceChargeShare = 0,
  otherDeductions = 0,
}) {
  const basicSalary = roundCurrency(employee.basicSalary || 0);
  const transportAllowance = roundCurrency(employee.transportAllowance || 0);
  const housingAllowance = roundCurrency(employee.housingAllowance || 0);
  const positionAllowance = roundCurrency(employee.positionAllowance || 0);

  const transportExemptCap = Number(hotel.transportExemptCap ?? 600);
  const nonTaxableAllowances = roundCurrency(Math.min(transportAllowance, transportExemptCap));
  const taxableTransportExcess = roundCurrency(Math.max(0, transportAllowance - transportExemptCap));
  const taxableAllowances = roundCurrency(
    taxableTransportExcess + housingAllowance + positionAllowance
  );

  // Sum approved attendance hours
  let regularHours = 0;
  let dayOt = 0;
  let nightOt = 0;
  let restDay = 0;
  let holiday = 0;
  for (const log of attendanceLogs) {
    regularHours += Number(log.regularHours || 0);
    dayOt += Number(log.dayOvertimeHours || 0);
    nightOt += Number(log.nightOvertimeHours || 0);
    restDay += Number(log.restDayHours || 0);
    holiday += Number(log.holidayHours || 0);
  }

  const otCalc = computeOvertimePay({
    basicSalary,
    monthlyWorkingHours: hotel.monthlyWorkingHours || 192,
    dayOvertimeHours: dayOt,
    nightOvertimeHours: nightOt,
    restDayHours: restDay,
    holidayHours: holiday,
  });

  const cleanScShare = roundCurrency(serviceChargeShare);
  const grossPay = roundCurrency(
    basicSalary +
      otCalc.totalOvertimePay +
      cleanScShare +
      taxableAllowances +
      nonTaxableAllowances
  );
  const taxableIncome = roundCurrency(Math.max(0, grossPay - nonTaxableAllowances));
  const incomeTaxPaye = calculateEthiopianPaye(taxableIncome);
  const pension = calculatePensionContributions(basicSalary, employee.contractType);
  const cleanOtherDed = roundCurrency(otherDeductions);

  const netPay = roundCurrency(
    Math.max(0, grossPay - incomeTaxPaye - pension.employeePension7Pct - cleanOtherDed)
  );

  return {
    basicSalary,
    regularHours: roundCurrency(regularHours),
    overtimePay: otCalc.totalOvertimePay,
    serviceChargeShare: cleanScShare,
    taxableAllowances,
    nonTaxableAllowances,
    grossPay,
    taxableIncome,
    incomeTaxPaye,
    employeePension7Pct: pension.employeePension7Pct,
    employerPension11Pct: pension.employerPension11Pct,
    otherDeductions: cleanOtherDed,
    netPay,
  };
}

module.exports = {
  ETHIOPIAN_PAYE_BRACKETS,
  calculateEthiopianPaye,
  calculatePensionContributions,
  getPeriodServiceChargePool,
  computeEmployeePayslip,
};

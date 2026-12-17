const { roundCurrency } = require('../utils/pricing');

const GUEST_RESIDENCY_TYPES = {
  DOMESTIC: 'DOMESTIC',
  FOREIGN_RESIDENT: 'FOREIGN_RESIDENT',
  INTERNATIONAL_TOURIST: 'INTERNATIONAL_TOURIST',
};

const SUPPORTED_GATEWAYS_BY_CURRENCY = {
  ETB: ['CHAPA', 'TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER'],
  USD: ['CHAPA_USD', 'INTERNATIONAL_CARD', 'WIRE_TRANSFER'],
};

const DEFAULT_CANCELLATION_POLICY =
  'Free cancellation up to 48 hours prior to check-in (14:00 EAT). Late cancellations or no-shows incur a 1-night room charge plus 10% service charge and applicable 15% VAT.';

/**
 * Determine booking settlement currency per National Bank of Ethiopia (NBE)
 * Foreign Exchange Directive No. FXD/01/2024:
 * - INTERNATIONAL_TOURIST -> priced and settled in USD
 * - DOMESTIC & FOREIGN_RESIDENT -> priced and settled in ETB
 */
function resolveCurrencyPolicy(guestType) {
  if (guestType === GUEST_RESIDENCY_TYPES.INTERNATIONAL_TOURIST) {
    return {
      currency: 'USD',
      nbeDirective: 'NBE Directive No. FXD/01/2024 (Foreign Tourist FX Settlement)',
      supportedGateways: SUPPORTED_GATEWAYS_BY_CURRENCY.USD,
    };
  }
  return {
    currency: 'ETB',
    nbeDirective: 'NBE Directive No. FXD/01/2024 (Domestic / Resident ETB Settlement)',
    supportedGateways: SUPPORTED_GATEWAYS_BY_CURRENCY.ETB,
  };
}

/**
 * Compute authoritative Ethiopian hotel booking pricing & fiscal receipt line items.
 *
 * Ethiopian Hospitality & Ministry of Revenues Calculation Standard:
 * - base_room_rate = nightly_rate * nights
 * - service_charge = 10% of base_room_rate (configurable on Hotel)
 * - vat_amount = 15% applied on (base_room_rate + service_charge) when hotel.isVatRegistered is true
 * - total_payable = base_room_rate + service_charge + vat_amount (fiscal invoice total)
 * - withholding_tax_amount = 2% of (base_room_rate + service_charge) if isCorporate && withholdingTaxApplicable
 * - net_payable_amount = total_payable - withholding_tax_amount
 */
function calculateBookingPricing({
  roomType,
  nights,
  roomCount = 1,
  guestType = GUEST_RESIDENCY_TYPES.DOMESTIC,
  hotel = {},
  isCorporate = false,
  withholdingTaxApplicable = false,
  overrideNightlyRate = null,
}) {
  const safeNights = Math.max(1, parseInt(nights, 10) || 1);
  const safeRoomCount = Math.max(1, parseInt(roomCount, 10) || 1);
  const currencyPolicy = resolveCurrencyPolicy(guestType);
  const currency = currencyPolicy.currency;

  const fxUsdRate = Number(hotel.fxUsdRate || 125) > 0 ? Number(hotel.fxUsdRate || 125) : 125;
  const serviceChargeRate =
    hotel.defaultServiceChargeRate !== undefined && hotel.defaultServiceChargeRate !== null
      ? Number(hotel.defaultServiceChargeRate)
      : 0.10;
  const isVatRegistered = hotel.isVatRegistered !== undefined ? Boolean(hotel.isVatRegistered) : true;
  const vatRate = isVatRegistered
    ? hotel.defaultVatRate !== undefined && hotel.defaultVatRate !== null
      ? Number(hotel.defaultVatRate)
      : 0.15
    : 0;
  const withholdingRate =
    hotel.withholdingTaxRate !== undefined && hotel.withholdingTaxRate !== null
      ? Number(hotel.withholdingTaxRate)
      : 0.02;

  let nightlyRate;
  let fxRateApplied = 1;

  if (overrideNightlyRate !== null && overrideNightlyRate !== undefined && Number(overrideNightlyRate) > 0) {
    nightlyRate = roundCurrency(overrideNightlyRate);
    fxRateApplied = currency === 'USD' ? fxUsdRate : 1;
  } else if (currency === 'USD') {
    const explicitUsd = roomType?.usdBasePrice ? Number(roomType.usdBasePrice) : 0;
    nightlyRate =
      explicitUsd > 0
        ? roundCurrency(explicitUsd)
        : roundCurrency(Number(roomType?.basePrice || 0) / fxUsdRate);
    fxRateApplied = fxUsdRate;
  } else {
    nightlyRate = roundCurrency(Number(roomType?.basePrice || 0));
    fxRateApplied = 1;
  }

  const baseRoomRate = roundCurrency(nightlyRate * safeNights * safeRoomCount);
  const serviceCharge = roundCurrency(baseRoomRate * serviceChargeRate);
  const taxableSubtotal = roundCurrency(baseRoomRate + serviceCharge);
  const vatAmount = isVatRegistered ? roundCurrency(taxableSubtotal * vatRate) : 0;
  const totalPayable = roundCurrency(taxableSubtotal + vatAmount);

  const applyWithholding = Boolean(isCorporate) && Boolean(withholdingTaxApplicable);
  const withholdingTaxAmount = applyWithholding
    ? roundCurrency(taxableSubtotal * withholdingRate)
    : 0;
  const netPayableAmount = roundCurrency(Math.max(0, totalPayable - withholdingTaxAmount));

  return {
    guestType,
    currency,
    nbeDirective: currencyPolicy.nbeDirective,
    supportedGateways: currencyPolicy.supportedGateways,
    fxRateApplied,
    nights: safeNights,
    roomCount: safeRoomCount,
    nightlyRate,
    baseRoomRate,
    serviceChargeRate,
    serviceCharge,
    taxableSubtotal,
    isVatRegistered,
    vatRate,
    vatAmount,
    withholdingTaxApplicable: applyWithholding,
    withholdingRate: applyWithholding ? withholdingRate : 0,
    withholdingTaxAmount,
    totalPayable,
    netPayableAmount,
    cancellationPolicySnapshot: hotel.defaultCancellationPolicy || DEFAULT_CANCELLATION_POLICY,
  };
}

module.exports = {
  GUEST_RESIDENCY_TYPES,
  SUPPORTED_GATEWAYS_BY_CURRENCY,
  DEFAULT_CANCELLATION_POLICY,
  resolveCurrencyPolicy,
  calculateBookingPricing,
};

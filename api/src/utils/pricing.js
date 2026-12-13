const SERVICE_CHARGE_RATE = 0.125; // 12.5% service charge
const VAT_RATE = 0.15; // 15% Ethiopian VAT

function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Compute server-side Ethiopian tax, family plan discount, and service charge breakdown in ETB.
 */
function computeOrderTotals(subtotal, discountPercent = 0) {
  const cleanSubtotal = roundCurrency(subtotal);
  const clampedPercent = Math.min(100, Math.max(0, Number(discountPercent || 0)));
  const discountAmount = roundCurrency(cleanSubtotal * (clampedPercent / 100));
  const discountedSubtotal = roundCurrency(Math.max(0, cleanSubtotal - discountAmount));
  const serviceCharge = roundCurrency(discountedSubtotal * SERVICE_CHARGE_RATE);
  const vatAmount = roundCurrency(discountedSubtotal * VAT_RATE);
  const total = roundCurrency(discountedSubtotal + serviceCharge + vatAmount);

  return {
    subtotal: cleanSubtotal,
    discountPercent: clampedPercent,
    discountAmount,
    discountedSubtotal,
    serviceCharge,
    vatAmount,
    total,
    totalAmount: total,
    currency: 'ETB',
  };
}

module.exports = {
  SERVICE_CHARGE_RATE,
  VAT_RATE,
  roundCurrency,
  computeOrderTotals,
};

export const CURRENCY_CODE = 'ETB';
export const SERVICE_CHARGE_RATE = 0.125; // 12.5%
export const VAT_RATE = 0.15; // 15% Ethiopian VAT

export function roundETB(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function formatETB(amount: number | string | undefined | null): string {
  const num = Number(amount || 0);
  const formatted = Number.isFinite(num)
    ? num.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : '0.00';
  return `${CURRENCY_CODE} ${formatted}`;
}

export function computeCartBreakdown(subtotal: number, discountPercent = 0) {
  const cleanSubtotal = roundETB(subtotal);
  const clampedPercent = Math.min(100, Math.max(0, Number(discountPercent || 0)));
  const discountAmount = roundETB(cleanSubtotal * (clampedPercent / 100));
  const discountedSubtotal = roundETB(Math.max(0, cleanSubtotal - discountAmount));
  const serviceCharge = roundETB(discountedSubtotal * SERVICE_CHARGE_RATE);
  const vatAmount = roundETB(discountedSubtotal * VAT_RATE);
  const total = roundETB(discountedSubtotal + serviceCharge + vatAmount);
  return {
    subtotal: cleanSubtotal,
    discountPercent: clampedPercent,
    discountAmount,
    discountedSubtotal,
    serviceCharge,
    vatAmount,
    total,
  };
}

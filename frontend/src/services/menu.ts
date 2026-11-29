
export type DiscountType = 'percentage' | 'flat';

export interface MenuItem {
  _id: string;
  name: string;
  category: string;
  description: string;
  image: string;

  halfPrice: number | null;
  fullPrice: number;

  discountType?: DiscountType;
  discountValue?: number;

  // Legacy discount field for older MongoDB records.
  discount?: number;

  prepMinutes: number;
  available: boolean;
}

export type PortionSize = 'half' | 'full';

export function getDiscountValue(item: MenuItem): number {
  return Number(item.discountValue ?? item.discount ?? 0);
}

export function getBasePrice(
  item: MenuItem,
  size: PortionSize
): number {
  return size === 'half'
    ? Number(item.halfPrice || 0)
    : Number(item.fullPrice || 0);
}

export function getDiscountedPrice(
  item: MenuItem,
  size: PortionSize
): number {
  const basePrice = getBasePrice(item, size);

  if (basePrice <= 0) return 0;

  const discountValue = getDiscountValue(item);

  if (discountValue <= 0) return basePrice;

  const discountType = item.discountType || 'percentage';

  const discountAmount =
    discountType === 'flat'
      ? discountValue
      : (basePrice * discountValue) / 100;

  return Math.round(
    Math.max(0, basePrice - discountAmount) * 100
  ) / 100;
}

export function getDiscountLabel(item: MenuItem): string {
  const value = getDiscountValue(item);

  if (!value) return '';

  return item.discountType === 'flat' && item.discountValue !== undefined
    ? `₹${value} OFF`
    : `${value}% OFF`;
}

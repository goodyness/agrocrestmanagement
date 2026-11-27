import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
export type MarketVariant = Tables<'market_variants'>;
export type MarketProduct = Tables<'market_products'> & { variants: MarketVariant[]; image?: string; images: string[] };
export const money = (value: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 }).format(value);
export const DEFAULT_DELIVERY = 1000;
export const MAX_PRODUCT_IMAGES = 3;
export function variantTotal(v: Pick<MarketVariant, 'unit' | 'price' | 'weight_kg'>, quantity: number) {
  return Math.round(Number(v.price) * quantity * (v.unit === 'kg' ? Number(v.weight_kg) : 1) * 100) / 100;
}
export function variantOptions(category: string) { return category === 'broiler' ? ['Live', 'Processed', 'Frozen'] : category === 'egg' ? ['Small', 'Medium', 'Big'] : []; }
export const unitLabel = (unit: string, n = 2) => unit === 'crate' ? (n === 1 ? 'crate' : 'crates') : unit === 'kg' ? (n === 1 ? 'bird' : 'birds') : (n === 1 ? 'animal' : 'animals');

export type PodLine = { productName: string; allowPod: boolean; podMinQuantity: number; quantity: number };
export type PodSettings = { enabled: boolean; minTotal: number | null };
/** Mirrors the server rule: returns reasons payment on delivery is not allowed (empty = allowed). */
export function podBlockers(lines: PodLine[], total: number, s: PodSettings): string[] {
  const out: string[] = [];
  if (!s.enabled) return ['Payment on delivery is currently unavailable.'];
  for (const l of lines) {
    if (!l.allowPod) out.push(`${l.productName} must be paid online.`);
    else if (l.quantity < l.podMinQuantity) out.push(`${l.productName}: payment on delivery needs at least ${l.podMinQuantity} units (you have ${l.quantity}).`);
  }
  if (s.minTotal !== null && total < s.minTotal) out.push(`Payment on delivery is only for orders of ${money(s.minTotal)} or more. Your total is ${money(total)}, so please pay online.`);
  return out;
}

// Load catalog products and short-lived signed image URLs through the server-side market-catalog function.
export async function loadMarket(admin = false): Promise<MarketProduct[]> {
  const { data, error } = await supabase.functions.invoke('market-catalog', { body: { admin } });
  if (error) throw error;
  const list = ((data as { products?: MarketProduct[] } | null)?.products || []) as MarketProduct[];
  list.forEach((p) => {
    p.images.forEach((url) => {
      const img = new Image();
      img.src = url;
    });
  });
  return list;
}

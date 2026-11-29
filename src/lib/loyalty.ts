export interface LoyaltyTier {
  id: string;
  tier_order: number;
  target_count: number;
  reward_name: string;
  reward_description: string | null;
  is_active: boolean;
}

export interface LoyaltySettings {
  id?: string;
  is_active: boolean;
  max_gap_days: number;
  warning_days_before: number;
  max_stamps_per_day: number;
}

export interface LoyaltyStamp {
  id: string;
  cycle_number: number;
  slot_number: number;
  sale_date: string;
  product_name: string;
  quantity: number;
  unit: string;
  total_amount: number;
  created_at: string;
}

export interface LoyaltyReward {
  id: string;
  tier_id: string;
  cycle_number: number;
  reward_name: string;
  target_count: number;
  status: "unlocked" | "delivered";
  unlocked_at: string;
  delivered_at: string | null;
}

export interface CustomerRewardsPayload {
  customer: {
    name: string;
    customer_type: string;
    has_email: boolean;
    email_masked: string | null;
    phone_masked: string | null;
  };
  account: {
    id: string;
    qr_token: string;
    cycle_number: number;
    current_count: number;
    status: "active" | "broken";
    effective_status: "active" | "broken";
    count_before_break: number | null;
    last_purchase_at: string | null;
    last_purchase_date: string | null;
    days_remaining: number | null;
    broken_at: string | null;
  };
  settings: LoyaltySettings;
  tiers: LoyaltyTier[];
  stamps: LoyaltyStamp[];
  rewards: LoyaltyReward[];
}

export interface StaffLookupPayload {
  customer: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    customer_type: string;
    branch_id: string | null;
  };
  account: {
    id: string;
    qr_token: string;
    cycle_number: number;
    current_count: number;
    status: "active" | "broken";
    effective_status: "active" | "broken";
    count_before_break: number | null;
    last_purchase_date: string | null;
    days_remaining: number | null;
    today_stamps: number;
    daily_cap: number;
  };
  settings: LoyaltySettings | null;
  tiers: LoyaltyTier[];
  next_tier: LoyaltyTier | null;
  rewards: LoyaltyReward[];
  permissions: {
    is_admin: boolean;
    is_partner_only: boolean;
    can_record_sales: boolean;
    can_redeem_rewards: boolean;
    allowed_batches: {
      id: string;
      species: string;
      species_type: string | null;
      branch_id: string | null;
    }[];
  };
}

export function formatNaira(amount: number): string {
  return `₦${Number(amount || 0).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function encodeLoyaltyQrValue(qrToken: string): string {
  return `AC-LOY:${qrToken}`;
}

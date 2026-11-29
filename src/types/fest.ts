export type UserRole = 'ADMIN' | 'VOLUNTEER';

export type RecipientRole = 'PARTICIPANT' | 'JUDGE' | 'GUEST' | 'VOLUNTEER';
export type TShirtSize = 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'NONE';
export type DistributionStatus = 'DELIVERED' | 'PENDING';
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'BKASH' | 'CHEQUE';

export interface AuthUser {
  uid: string;
  email: string;
  full_name: string;
  role: UserRole;
}

export interface Recipient {
  id: string;
  qr_code_hash: string;
  full_name: string;
  role: RecipientRole;
  segment_name: string | null;
  team_name: string | null;
  tshirt_size: TShirtSize;
  phone: string;
}

export interface GiftItem {
  id: string;
  item_name: string;
  variant: string | null;
  total_quantity: number;
  distributed_quantity: number;
  remaining_quantity: number;
  low_stock_alert: boolean;
}

export interface KitItem {
  id: string;
  kit_id: string;
  gift_item_id: string;
  quantity_per_kit: number;
  gift_item_detail?: GiftItem;
}

export interface GiftKit {
  id: string;
  kit_name: string;
  target_role: 'PARTICIPANT' | 'JUDGE' | 'GUEST';
  items: KitItem[];
}

export interface GiftDistribution {
  id: string;
  recipient_id: string;
  recipient_name: string;
  gift_item_id: string;
  gift_item_name: string;
  gift_item_variant: string | null;
  distributed_by_uid: string | null;
  distributed_by_name: string | null;
  status: DistributionStatus;
  distributed_at: string;
}

export interface ScannedKitItem {
  gift_item_id: string;
  item_name: string;
  variant: string | null;
  quantity_per_kit: number;
  remaining_quantity: number;
  low_stock_alert: boolean;
  distribution_status: 'DELIVERED' | 'PENDING' | 'NOT_DISTRIBUTED';
  distributed_at: string | null;
  distributed_by: string | null;
}

export interface RecipientScanResult {
  recipient: Recipient;
  assigned_kit: {
    id: string;
    kit_name: string;
    target_role: string;
  } | null;
  items: ScannedKitItem[];
  all_delivered: boolean;
}

export interface Prize {
  id: string;
  segment_name: string;
  position: string;
  prize_money: number;
  crest_included: boolean;
  winner_team_or_name: string;
  received_by_recipient_id: string | null;
  received_by_name: string | null;
  payment_method: PaymentMethod;
  transaction_or_receipt_no: string | null;
  is_handed_over: boolean;
  handed_over_by_uid: string | null;
  handed_over_by_name: string | null;
  handed_over_at: string | null;
}

export interface DashboardStats {
  inventory: {
    total_stock: number;
    total_distributed: number;
    total_remaining: number;
    low_stock_count: number;
    low_stock_items: GiftItem[];
  };
  tshirt_size_stock: {
    id: string;
    variant: string;
    total_quantity: number;
    distributed_quantity: number;
    remaining_quantity: number;
    low_stock_alert: boolean;
  }[];
  prizes: {
    total_prizes: number;
    handed_over_count: number;
    pending_count: number;
    total_prize_money: string;
  };
  volunteer_leaderboard: {
    uid: string;
    name: string;
    delivered_count: number;
  }[];
  recipients_count: number;
  pending_distributions_count: number;
}

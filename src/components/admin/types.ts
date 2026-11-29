export type AdminSection =
  | 'overview'
  | 'products'
  | 'orders'
  | 'licenses'
  | 'clients'
  | 'commissions'
  | 'tickets'
  | 'coupons'
  | 'integrations'
  | 'settings';

export interface AdminOrderItem {
  id: number;
  product_id: number;
  product_name: string;
  category: string;
  slug: string;
  price_cents: number;
  quantity: number;
}

export interface AdminOrderRow {
  id: number;
  order_number: string;
  client_name: string | null;
  client_email: string | null;
  total_cents: number;
  discount_cents?: number;
  coupon_code?: string;
  status: string;
  payment_method: string;
  paypal_order_id: string;
  paypal_capture_id: string;
  created_at: string;
  items?: AdminOrderItem[];
}

export interface AdminLicenseRow {
  id: number;
  license_key: string;
  user_id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  category: string;
  slug?: string;
  client_name: string | null;
  client_email: string | null;
  bound_target: string;
  active: number;
  created_at: string;
}

export interface AdminClientRow {
  id: number;
  email: string;
  name: string;
  discord_tag: string;
  role: string;
  created_at: string;
  order_count: number;
  license_count: number;
  total_spent_cents: number;
}

export interface AdminCustomOrderRow {
  id: number;
  request_code: string;
  client_name: string;
  client_email: string;
  discord_tag: string;
  category: string;
  budget_tier: string;
  timeline: string;
  project_brief: string;
  quoted_cents: number | null;
  status: string;
  admin_notes: string;
}

export interface AdminTicketRow {
  id: number;
  ticket_code: string;
  client_name: string | null;
  client_email: string | null;
  subject: string;
  category: string;
  order_ref: string;
  status: string;
  updated_at: string;
}

export interface AdminCouponRow {
  id: number;
  code: string;
  discount_percent: number;
  max_uses: number | null;
  uses_count: number;
  active: number;
  expires_at: string | null;
  created_at: string;
}

export interface AdminOverviewStats {
  totalRevenueCents: number;
  completedOrdersCount: number;
  totalOrdersCount: number;
  publishedProductsCount: number;
  totalProductsCount: number;
  activeLicensesCount: number;
  openTicketsCount: number;
  pendingQuotesCount: number;
  totalClientsCount: number;
}

export interface StorageOverview {
  activeDriver: 'sqlite' | 'supabase' | 'firebase';
  configuredDriverEnv: string;
  sqlite: {
    ready: boolean;
    path: string;
    tableCounts: Record<string, number>;
  };
  supabase: {
    configured: boolean;
    urlHost: string | null;
  };
  firebase: {
    configured: boolean;
    projectId: string | null;
  };
}

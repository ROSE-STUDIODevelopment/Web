export const SUPABASE_POSTGRES_SCHEMA = `-- Rose Studio — Supabase PostgreSQL Schema (1:1 parity with SQLite)
-- Run inside Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql)

CREATE TABLE IF NOT EXISTS public.users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  discord_tag TEXT DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'client',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.products (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  category TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '1.0.0',
  compatibility TEXT NOT NULL DEFAULT '',
  features_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  thumbnail_url TEXT NOT NULL DEFAULT '',
  download_url TEXT NOT NULL DEFAULT '',
  seo_keywords TEXT NOT NULL DEFAULT '',
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(category, slug)
);

CREATE TABLE IF NOT EXISTS public.orders (
  id BIGSERIAL PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  total_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  payment_method TEXT NOT NULL DEFAULT 'paypal_sandbox',
  paypal_order_id TEXT DEFAULT '',
  paypal_capture_id TEXT DEFAULT '',
  payer_email TEXT DEFAULT '',
  custom_order_id BIGINT DEFAULT NULL,
  coupon_code TEXT DEFAULT '',
  discount_cents INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL,
  product_name TEXT NOT NULL,
  category TEXT NOT NULL,
  slug TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS public.licenses (
  id BIGSERIAL PRIMARY KEY,
  license_key TEXT NOT NULL UNIQUE,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  order_id BIGINT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL,
  product_name TEXT NOT NULL,
  category TEXT NOT NULL,
  bound_target TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.custom_orders (
  id BIGSERIAL PRIMARY KEY,
  request_code TEXT NOT NULL UNIQUE,
  user_id BIGINT DEFAULT NULL,
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  discord_tag TEXT NOT NULL,
  category TEXT NOT NULL,
  budget_tier TEXT NOT NULL,
  timeline TEXT NOT NULL,
  project_brief TEXT NOT NULL,
  quoted_cents INTEGER DEFAULT NULL,
  status TEXT NOT NULL DEFAULT 'reviewing',
  admin_notes TEXT DEFAULT '',
  paid_order_id BIGINT DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tickets (
  id BIGSERIAL PRIMARY KEY,
  ticket_code TEXT NOT NULL UNIQUE,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  category TEXT NOT NULL,
  order_ref TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ticket_messages (
  id BIGSERIAL PRIMARY KEY,
  ticket_id BIGINT NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coupons (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  discount_percent INTEGER NOT NULL,
  max_uses INTEGER DEFAULT NULL,
  uses_count INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.studio_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_products_cat_slug ON public.products(category, slug);
CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_licenses_user ON public.licenses(user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_user ON public.tickets(user_id);

-- Recommended Row Level Security: enable RLS on all public tables when using client keys
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public published catalog read" ON public.products
  FOR SELECT USING (published = TRUE);

CREATE POLICY "Public studio settings read" ON public.studio_settings
  FOR SELECT USING (TRUE);
`;

export const FIREBASE_FIRESTORE_TEMPLATE = {
  driver: 'firebase',
  notes: 'Collection blueprint for migrating Rose Studio SQLite tables to Cloud Firestore.',
  collections: {
    products: {
      documentId: '{category}__{slug}',
      fields: [
        'name',
        'slug',
        'category',
        'priceCents',
        'shortDescription',
        'fullDescription',
        'version',
        'compatibility',
        'features',
        'thumbnailUrl',
        'downloadUrl',
        'seoKeywords',
        'published',
        'createdAt',
        'updatedAt',
      ],
    },
    users: {
      documentId: '{uid}',
      fields: ['email', 'name', 'discordTag', 'role', 'createdAt'],
    },
    orders: {
      documentId: '{orderNumber}',
      fields: [
        'orderNumber',
        'userId',
        'totalCents',
        'discountCents',
        'couponCode',
        'status',
        'paymentMethod',
        'paypalOrderId',
        'paypalCaptureId',
        'items',
        'createdAt',
      ],
    },
    licenses: {
      documentId: '{licenseKey}',
      fields: ['licenseKey', 'userId', 'orderId', 'productId', 'productName', 'category', 'boundTarget', 'active', 'createdAt'],
    },
    custom_orders: {
      documentId: '{requestCode}',
      fields: [
        'requestCode',
        'userId',
        'clientName',
        'clientEmail',
        'discordTag',
        'category',
        'budgetTier',
        'timeline',
        'projectBrief',
        'quotedCents',
        'status',
        'adminNotes',
        'createdAt',
      ],
    },
    tickets: {
      documentId: '{ticketCode}',
      subcollections: ['messages'],
      fields: ['ticketCode', 'userId', 'subject', 'category', 'orderRef', 'status', 'createdAt', 'updatedAt'],
    },
    coupons: {
      documentId: '{code}',
      fields: ['code', 'discountPercent', 'maxUses', 'usesCount', 'active', 'expiresAt', 'createdAt'],
    },
    studio_settings: {
      documentId: 'public',
      fields: ['announcementEnabled', 'announcementText', 'announcementLink', 'commissionsOpen', 'discordUrl', 'supportEmail'],
    },
  },
  sampleFirestoreRules: `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /products/{productId} {
      allow read: if resource.data.published == true;
      allow write: if request.auth != null && request.auth.token.role == 'admin';
    }
    match /studio_settings/{docId} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.token.role == 'admin';
    }
    match /orders/{orderId} {
      allow read: if request.auth != null && (resource.data.userId == request.auth.uid || request.auth.token.role == 'admin');
    }
    match /licenses/{licenseId} {
      allow read: if request.auth != null && resource.data.userId == request.auth.uid;
      allow update: if request.auth != null && resource.data.userId == request.auth.uid
                    && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['boundTarget']);
    }
  }
}`,
};

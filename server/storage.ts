import { db } from './db';
import { FIREBASE_FIRESTORE_TEMPLATE } from './adapters/migrationTemplates';
import { isPublicExternalHttpsUrl } from './security';

export type StorageDriver = 'sqlite' | 'supabase' | 'firebase';

export interface StorageOverview {
  activeDriver: StorageDriver;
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

export function resolveConfiguredDriver(raw?: string): StorageDriver {
  const val = (raw ?? process.env.DB_DRIVER ?? 'sqlite').trim().toLowerCase();
  if (val === 'supabase' || val === 'firebase') return val;
  return 'sqlite';
}

export function isValidSupabaseUrl(raw?: string): boolean {
  return isPublicExternalHttpsUrl(raw);
}

export function getStorageOverview(): StorageOverview {
  const driverEnv = (process.env.DB_DRIVER || 'sqlite').trim();
  const activeDriver = resolveConfiguredDriver(driverEnv);

  const supabaseUrl = process.env.SUPABASE_URL?.trim() || '';
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  const supabaseConfigured = isValidSupabaseUrl(supabaseUrl) && supabaseKey.length >= 20;

  let urlHost: string | null = null;
  if (isValidSupabaseUrl(supabaseUrl)) {
    urlHost = new URL(supabaseUrl).hostname;
  }

  const firebaseProjectId = process.env.FIREBASE_PROJECT_ID?.trim() || null;
  const firebaseConfigured = Boolean(firebaseProjectId);

  const countTable = (table: string): number => {
    const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number };
    return row.count;
  };

  return {
    activeDriver,
    configuredDriverEnv: driverEnv,
    sqlite: {
      ready: true,
      path: 'data/rose_studios.sqlite',
      tableCounts: {
        products: countTable('products'),
        users: countTable('users'),
        orders: countTable('orders'),
        licenses: countTable('licenses'),
        custom_orders: countTable('custom_orders'),
        tickets: countTable('tickets'),
        coupons: countTable('coupons'),
        studio_settings: countTable('studio_settings'),
      },
    },
    supabase: {
      configured: supabaseConfigured,
      urlHost,
    },
    firebase: {
      configured: firebaseConfigured,
      projectId: firebaseProjectId,
    },
  };
}

export function exportPortableStudioSnapshot() {
  const users = db
    .prepare('SELECT id, email, name, discord_tag, role, created_at FROM users ORDER BY id ASC')
    .all();
  const products = db.prepare('SELECT * FROM products ORDER BY id ASC').all();
  const orders = db.prepare('SELECT * FROM orders ORDER BY id ASC').all();
  const orderItems = db.prepare('SELECT * FROM order_items ORDER BY id ASC').all();
  const licenses = db.prepare('SELECT * FROM licenses ORDER BY id ASC').all();
  const customOrders = db.prepare('SELECT * FROM custom_orders ORDER BY id ASC').all();
  const tickets = db.prepare('SELECT * FROM tickets ORDER BY id ASC').all();
  const ticketMessages = db.prepare('SELECT * FROM ticket_messages ORDER BY id ASC').all();
  const coupons = db.prepare('SELECT * FROM coupons ORDER BY id ASC').all();
  const studioSettings = db.prepare('SELECT * FROM studio_settings ORDER BY key ASC').all();

  return {
    exportedAt: new Date().toISOString(),
    sourceDriver: 'sqlite',
    studio: 'Rose Studio',
    firestoreCollectionBlueprint: FIREBASE_FIRESTORE_TEMPLATE.collections,
    data: {
      users,
      products,
      orders,
      order_items: orderItems,
      licenses,
      custom_orders: customOrders,
      tickets,
      ticket_messages: ticketMessages,
      coupons,
      studio_settings: studioSettings,
    },
  };
}

export async function testProviderConnection(target: 'supabase' | 'firebase'): Promise<{
  ok: boolean;
  provider: 'supabase' | 'firebase';
  message: string;
}> {
  if (target === 'supabase') {
    const supabaseUrl = process.env.SUPABASE_URL?.trim();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!isValidSupabaseUrl(supabaseUrl) || !serviceKey) {
      return {
        ok: false,
        provider: 'supabase',
        message: 'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment secrets to enable live Supabase REST calls.',
      };
    }
    try {
      const res = await fetch(`${supabaseUrl!.replace(/\/+$/, '')}/rest/v1/products?select=id&limit=1`, {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        return { ok: true, provider: 'supabase', message: 'Connected to Supabase PostgREST and verified products table.' };
      }
      return {
        ok: false,
        provider: 'supabase',
        message: `Supabase responded with HTTP ${res.status}. Run supabase-schema.sql in Supabase SQL Editor if tables are not created yet.`,
      };
    } catch (err) {
      return {
        ok: false,
        provider: 'supabase',
        message: err instanceof Error ? err.message : 'Network error connecting to Supabase.',
      };
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (!projectId) {
    return {
      ok: false,
      provider: 'firebase',
      message: 'Set FIREBASE_PROJECT_ID in environment secrets (or provision Firebase in AI Studio) to enable Firestore.',
    };
  }
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/studio_settings/public`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (res.ok || res.status === 404 || res.status === 403) {
      return {
        ok: true,
        provider: 'firebase',
        message: `Firestore endpoint reachable for project "${projectId}" (HTTP ${res.status}).`,
      };
    }
    return {
      ok: false,
      provider: 'firebase',
      message: `Unexpected Firestore response (HTTP ${res.status}) for project "${projectId}".`,
    };
  } catch (err) {
    return {
      ok: false,
      provider: 'firebase',
      message: err instanceof Error ? err.message : 'Network error reaching Firestore endpoint.',
    };
  }
}

export async function pushCatalogAndSettingsToSupabase(): Promise<{
  ok: boolean;
  syncedProducts: number;
  syncedSettings: number;
  message: string;
}> {
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!isValidSupabaseUrl(supabaseUrl) || !serviceKey) {
    return {
      ok: false,
      syncedProducts: 0,
      syncedSettings: 0,
      message: 'Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Secrets before pushing SQLite data.',
    };
  }

  const base = supabaseUrl!.replace(/\/+$/, '');
  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };

  const products = db.prepare('SELECT * FROM products').all() as Array<Record<string, unknown>>;
  const settings = db.prepare('SELECT * FROM studio_settings').all() as Array<{ key: string; value: string }>;

  if (products.length > 0) {
    const payload = products.map((p) => ({
      name: p.name,
      slug: p.slug,
      category: p.category,
      price_cents: p.price_cents,
      short_description: p.short_description,
      full_description: p.full_description,
      version: p.version,
      compatibility: p.compatibility,
      features_json: JSON.parse(String(p.features_json || '[]')),
      thumbnail_url: p.thumbnail_url,
      download_url: p.download_url,
      seo_keywords: p.seo_keywords,
      published: Boolean(p.published),
    }));
    const prodRes = await fetch(`${base}/rest/v1/products?on_conflict=category,slug`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    if (!prodRes.ok) {
      return {
        ok: false,
        syncedProducts: 0,
        syncedSettings: 0,
        message: `Supabase products sync failed (HTTP ${prodRes.status}). Ensure supabase-schema.sql has been applied.`,
      };
    }
  }

  if (settings.length > 0) {
    const setRes = await fetch(`${base}/rest/v1/studio_settings?on_conflict=key`, {
      method: 'POST',
      headers,
      body: JSON.stringify(settings),
      signal: AbortSignal.timeout(8000),
    });
    if (!setRes.ok) {
      return {
        ok: false,
        syncedProducts: products.length,
        syncedSettings: 0,
        message: `Supabase settings sync failed (HTTP ${setRes.status}).`,
      };
    }
  }

  return {
    ok: true,
    syncedProducts: products.length,
    syncedSettings: settings.length,
    message: `Synced ${products.length} products and ${settings.length} settings to Supabase.`,
  };
}

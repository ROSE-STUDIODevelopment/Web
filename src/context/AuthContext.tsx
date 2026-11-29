import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { Product } from '../shared/catalog';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  discordTag?: string;
  role: 'client' | 'admin';
}

export interface CartItem {
  productId: number;
  name: string;
  category: string;
  slug: string;
  priceCents: number;
  thumbnailUrl: string;
  quantity: number;
}

interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  adminToken: string | null;
  adminUser: AuthUser | null;
  cart: CartItem[];
  setClientSession: (token: string, user: AuthUser) => void;
  setAdminSession: (token: string, admin: AuthUser) => void;
  logoutClient: () => void;
  logoutAdmin: () => void;
  addToCart: (product: Product) => void;
  removeFromCart: (productId: number) => void;
  updateCartQuantity: (productId: number, quantity: number) => void;
  clearCart: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Tokens live strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AuthUser | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);

  const setClientSession = useCallback((nextToken: string, nextUser: AuthUser) => {
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const setAdminSession = useCallback((nextToken: string, nextAdmin: AuthUser) => {
    setAdminToken(nextToken);
    setAdminUser(nextAdmin);
  }, []);

  const logoutClient = useCallback(() => {
    if (token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true,
      }).catch(() => {});
    }
    setToken(null);
    setUser(null);
  }, [token]);

  const logoutAdmin = useCallback(() => {
    if (adminToken) {
      fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        keepalive: true,
      }).catch(() => {});
    }
    setAdminToken(null);
    setAdminUser(null);
  }, [adminToken]);

  const addToCart = useCallback((product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          category: product.category,
          slug: product.slug,
          priceCents: product.priceCents,
          thumbnailUrl: product.thumbnailUrl,
          quantity: 1,
        },
      ];
    });
  }, []);

  const removeFromCart = useCallback((productId: number) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const updateCartQuantity = useCallback((productId: number, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity: Math.min(20, quantity) } : i))
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      adminToken,
      adminUser,
      cart,
      setClientSession,
      setAdminSession,
      logoutClient,
      logoutAdmin,
      addToCart,
      removeFromCart,
      updateCartQuantity,
      clearCart,
    }),
    [
      token,
      user,
      adminToken,
      adminUser,
      cart,
      setClientSession,
      setAdminSession,
      logoutClient,
      logoutAdmin,
      addToCart,
      removeFromCart,
      updateCartQuantity,
      clearCart,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

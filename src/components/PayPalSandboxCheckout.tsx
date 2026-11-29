import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, Tag, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatPriceUsd, normalizeCouponCode } from '../shared/catalog';

interface PayPalSandboxCheckoutProps {
  items?: Array<{ productId: number; quantity: number }>;
  customOrderId?: number;
  totalCents: number;
  summaryLabel: string;
  onSuccess?: (result: { orderNumber: string; captureId: string; licenses: string[] }) => void;
}

interface PendingSandboxOrder {
  orderId: number;
  orderNumber: string;
  paypalOrderId: string;
  approvalUrl: string | null;
  gatewayMode: 'live_sandbox' | 'sandbox_simulator';
  totalCents: number;
}

interface AppliedCoupon {
  code: string;
  discountPercent: number;
  discountCents: number;
  finalCents: number;
}

export function PayPalSandboxCheckout({
  items,
  customOrderId,
  totalCents,
  summaryLabel,
  onSuccess,
}: PayPalSandboxCheckoutProps) {
  const { token, user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingOrder, setPendingOrder] = useState<PendingSandboxOrder | null>(null);
  const [sandboxBuyerEmail, setSandboxBuyerEmail] = useState(user?.email || 'sb-buyer@personal.example.com');

  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);

  const [completed, setCompleted] = useState<{
    orderNumber: string;
    captureId: string;
    licenses: string[];
  } | null>(null);

  const effectiveTotalCents = appliedCoupon && !customOrderId ? appliedCoupon.finalCents : totalCents;

  const handleApplyCoupon = async () => {
    const cleaned = normalizeCouponCode(couponInput);
    if (!cleaned) {
      setCouponError('Enter a promo code to apply.');
      return;
    }
    setCouponError(null);
    setCouponLoading(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleaned, subtotalCents: totalCents }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedCoupon(null);
        setCouponError(data.error || 'Promo code could not be applied.');
        return;
      }
      setAppliedCoupon({
        code: data.code,
        discountPercent: data.discountPercent,
        discountCents: data.discountCents,
        finalCents: data.finalCents,
      });
      setCouponInput(data.code);
    } catch {
      setCouponError('Network error validating promo code.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleInitiatePayPal = async () => {
    if (!token) {
      setError('Please sign in to your client account before starting PayPal Sandbox checkout.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/paypal/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(
          customOrderId
            ? { customOrderId }
            : { items, ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}) }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not initiate PayPal Sandbox order.');
        return;
      }
      setPendingOrder(data as PendingSandboxOrder);
    } catch {
      setError('Network error communicating with payment server.');
    } finally {
      setLoading(false);
    }
  };

  const handleCaptureSandbox = async () => {
    if (!token || !pendingOrder) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/paypal/capture-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderId: pendingOrder.orderId,
          paypalOrderId: pendingOrder.paypalOrderId,
          payerEmail: sandboxBuyerEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to capture PayPal Sandbox payment.');
        return;
      }
      const result = {
        orderNumber: data.orderNumber as string,
        captureId: data.captureId as string,
        licenses: (data.licenses || []) as string[],
      };
      setCompleted(result);
      setPendingOrder(null);
      onSuccess?.(result);
    } catch {
      setError('Network error while capturing payment.');
    } finally {
      setLoading(false);
    }
  };

  if (completed) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-[#121217] p-6 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-lg font-display font-semibold text-white">
              Order {completed.orderNumber} Confirmed
            </h3>
            <p className="text-sm text-zinc-400 mt-1">
              PayPal Sandbox Capture ID:{' '}
              <span className="font-mono text-zinc-200">{completed.captureId}</span>
            </p>
          </div>
        </div>

        {completed.licenses.length > 0 && (
          <div className="pt-3 border-t border-white/[0.08] space-y-2">
            <p className="text-xs font-medium text-zinc-400">Issued License Keys</p>
            <div className="space-y-1.5">
              {completed.licenses.map((key) => (
                <div
                  key={key}
                  className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.08] font-mono text-xs text-red-300"
                >
                  {key}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 flex flex-wrap gap-3">
          <Link
            to="/dashboard/licenses"
            className="btn-crimson inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium bg-red-600 hover:bg-red-500 text-white rounded-lg"
          >
            View Licenses
          </Link>
          <Link
            to="/products"
            className="inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg"
          >
            Continue Browsing
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-5">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div>
          <p className="text-xs text-zinc-400">PayPal Sandbox Gateway</p>
          <h3 className="text-base font-display font-semibold text-white mt-0.5">{summaryLabel}</h3>
        </div>
        <div className="text-right">
          {appliedCoupon && !customOrderId && (
            <p className="font-mono text-xs text-zinc-500 line-through tabular-nums">
              {formatPriceUsd(totalCents)}
            </p>
          )}
          <span className="font-mono text-lg font-semibold text-white tabular-nums">
            {formatPriceUsd(effectiveTotalCents)}
          </span>
        </div>
      </div>

      {!customOrderId && !pendingOrder && totalCents > 0 && (
        <div className="space-y-2">
          <label htmlFor="promo-code-input" className="block text-xs text-zinc-400">
            Promo Code (optional)
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="promo-code-input"
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="ROSE25"
                disabled={Boolean(appliedCoupon)}
                className="w-full pl-8 pr-3 py-2 text-xs font-mono rounded-lg bg-[#09090B] border border-white/10 text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500 disabled:opacity-70"
              />
            </div>
            {appliedCoupon ? (
              <button
                type="button"
                aria-label="Remove promo code"
                onClick={() => {
                  setAppliedCoupon(null);
                  setCouponInput('');
                  setCouponError(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-white/10 text-zinc-300 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleApplyCoupon}
                disabled={couponLoading}
                className="px-4 py-2 text-xs font-medium border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-white rounded-lg cursor-pointer disabled:opacity-60"
              >
                {couponLoading ? 'Checking...' : 'Apply'}
              </button>
            )}
          </div>
          {couponError && <p className="text-xs text-red-400">{couponError}</p>}
          {appliedCoupon && (
            <div className="flex items-center justify-between text-xs text-emerald-300 bg-emerald-950/25 border border-emerald-500/25 rounded-lg px-3 py-2">
              <span>
                Code <span className="font-mono font-semibold">{appliedCoupon.code}</span> ({appliedCoupon.discountPercent}% off)
              </span>
              <span className="font-mono tabular-nums">-{formatPriceUsd(appliedCoupon.discountCents)}</span>
            </div>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {!user ? (
        <div className="space-y-3">
          <p className="text-sm text-zinc-400">
            Sign in or create a Rose Studio client account to link your PayPal Sandbox order, license keys, and downloads.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/login"
              className="btn-crimson inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium bg-red-600 hover:bg-red-500 text-white rounded-lg"
            >
              Sign In to Checkout
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg"
            >
              Create Account
            </Link>
          </div>
        </div>
      ) : !pendingOrder ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={handleInitiatePayPal}
            disabled={loading}
            className="btn-crimson w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white rounded-lg cursor-pointer"
          >
            <CreditCard className="w-4 h-4" />
            <span>{loading ? 'Creating Sandbox Order...' : 'Pay with PayPal Sandbox'}</span>
          </button>
          <div className="flex items-center justify-center gap-2 text-xs text-zinc-500">
            <Lock className="w-3.5 h-3.5" />
            <span>Sandbox test mode · Instant license provisioning</span>
          </div>
        </div>
      ) : (
        <div className="space-y-4 rounded-lg border border-white/10 bg-[#09090B] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Sandbox Order Token</span>
            <span className="font-mono text-zinc-200">{pendingOrder.paypalOrderId}</span>
          </div>

          {pendingOrder.approvalUrl ? (
            <div className="space-y-3">
              <p className="text-sm text-zinc-300">
                Your live PayPal Sandbox order is ready. Approve it on PayPal Sandbox or complete capture below once approved.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={pendingOrder.approvalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-crimson inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium bg-red-600 hover:bg-red-500 text-white rounded-lg"
                >
                  Open PayPal Sandbox Approval
                </a>
                <button
                  type="button"
                  onClick={handleCaptureSandbox}
                  disabled={loading}
                  className="btn-crimson inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium border border-white/15 text-white hover:bg-white/5 rounded-lg cursor-pointer"
                >
                  {loading ? 'Capturing...' : 'Verify & Capture Payment'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <ShieldCheck className="w-4 h-4 text-red-500 shrink-0" />
                <span>PayPal Sandbox Test Approval ({pendingOrder.orderNumber})</span>
              </div>
              <div>
                <label htmlFor="sandbox-payer-email" className="block text-xs text-zinc-400 mb-1.5">
                  Sandbox Buyer Email
                </label>
                <input
                  id="sandbox-payer-email"
                  type="email"
                  value={sandboxBuyerEmail}
                  onChange={(e) => setSandboxBuyerEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[#121217] border border-white/10 text-white focus:outline-none focus:border-red-500"
                />
              </div>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleCaptureSandbox}
                  disabled={loading}
                  className="btn-crimson flex-1 inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white rounded-lg cursor-pointer"
                >
                  {loading ? 'Processing...' : 'Approve & Capture Sandbox Payment'}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingOrder(null)}
                  disabled={loading}
                  className="px-4 py-2.5 text-sm font-medium text-zinc-400 hover:text-white border border-white/10 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

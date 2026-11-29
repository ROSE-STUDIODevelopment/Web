import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Minus, Plus, Trash2 } from 'lucide-react';
import { PayPalSandboxCheckout } from '../components/PayPalSandboxCheckout';
import { useAuth } from '../context/AuthContext';
import { usePageSeo } from '../hooks/usePageSeo';
import {
  buildProductPath,
  calculateCartTotals,
  formatPriceUsd,
  getCategoryMeta,
} from '../shared/catalog';

export function CheckoutPage() {
  const { cart, updateCartQuantity, removeFromCart, clearCart } = useAuth();
  const { subtotalCents, itemCount } = calculateCartTotals(cart);
  const [completedReceipt, setCompletedReceipt] = useState<{
    orderNumber: string;
    captureId: string;
    licenses: string[];
  } | null>(null);

  usePageSeo({
    title: 'Checkout – PayPal Sandbox | Rose Studio',
    description: 'Review your Rose Studio cart and complete testing or live sandbox checkout via PayPal Sandbox.',
    canonicalPath: '/checkout',
  });

  return (
    <div className="pb-16 space-y-8">
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="absolute inset-0 pointer-events-none">
          <img
            src="/src/assets/images/bg_crimson_silk_abstract_1795810769809.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/92 via-[#09090B]/70 to-[#09090B]/35" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/35 via-transparent to-[#09090B]" />
        </div>
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-xs font-medium text-red-400">PayPal Sandbox Checkout</p>
          <h1 className="text-3xl font-display font-bold tracking-tight text-white mt-1">
            {completedReceipt ? 'Payment Confirmed' : 'Order Summary'}
          </h1>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">

      {completedReceipt ? (
        <div className="rounded-xl border border-emerald-500/30 bg-[#121217] p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-xl font-display font-semibold text-white">
                Order {completedReceipt.orderNumber} Confirmed
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                PayPal Sandbox Capture ID:{' '}
                <span className="font-mono text-zinc-200">{completedReceipt.captureId}</span>
              </p>
            </div>
          </div>

          {completedReceipt.licenses.length > 0 && (
            <div className="pt-4 border-t border-white/[0.08] space-y-2">
              <p className="text-xs font-medium text-zinc-400">Issued License Keys</p>
              <div className="space-y-2">
                {completedReceipt.licenses.map((key) => (
                  <div
                    key={key}
                    className="px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/[0.08] font-mono text-xs text-red-300 select-all"
                  >
                    {key}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              to="/dashboard"
              className="btn-crimson inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg"
            >
              View in Dashboard
            </Link>
            <Link
              to="/products"
              className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg"
            >
              Continue Browsing
            </Link>
          </div>
        </div>
      ) : cart.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-10 text-center space-y-4">
          <h2 className="text-xl font-display font-semibold text-white">Your cart is empty</h2>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Browse the Rose Studio catalog to select a license, or check your Client Dashboard to pay an approved custom commission quote.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link
              to="/products"
              className="btn-crimson inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium bg-red-600 hover:bg-red-500 text-white rounded-lg"
            >
              Browse Products
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg"
            >
              Client Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-3">
            {cart.map((item) => {
              const catMeta = getCategoryMeta(item.category);
              return (
                <div
                  key={item.productId}
                  className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs text-zinc-400">{catMeta?.label ?? item.category}</p>
                    <Link
                      to={buildProductPath(item.category, item.slug)}
                      className="text-base font-display font-semibold text-white hover:text-red-400 transition-colors"
                    >
                      {item.name}
                    </Link>
                    <p className="font-mono text-xs text-zinc-400 tabular-nums">
                      {formatPriceUsd(item.priceCents)} each
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#09090B]">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                        className="p-2 text-zinc-400 hover:text-white cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 font-mono text-xs text-white tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                        className="p-2 text-zinc-400 hover:text-white cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="font-mono text-sm font-semibold text-white tabular-nums min-w-[72px] text-right">
                      {formatPriceUsd(item.priceCents * item.quantity)}
                    </span>

                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeFromCart(item.productId)}
                      className="p-2 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-5">
            <PayPalSandboxCheckout
              items={cart.map((c) => ({ productId: c.productId, quantity: c.quantity }))}
              totalCents={subtotalCents}
              summaryLabel={`${itemCount} License ${itemCount === 1 ? 'Item' : 'Items'}`}
              onSuccess={(result) => {
                setCompletedReceipt(result);
                clearCart();
              }}
            />
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

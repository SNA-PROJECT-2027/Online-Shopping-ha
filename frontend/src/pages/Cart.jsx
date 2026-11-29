import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Trash2 } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../context/SettingsContext";
import { ordersApi } from "../services/api";

function generateIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function Cart() {
  const { cart, subtotal, updateQty, removeFromCart, refreshCart } = useCart();
  const { isAuthenticated, user } = useAuth();
  const { settings } = useSettings();

  const [shipping, setShipping] = useState({
    fullName: "",
    street: "",
    city: "",
    postalCode: "",
    country: "Algeria",
    phone: "",
  });
  const [paymentMethod, setPaymentMethod] = useState("card");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [error, setError] = useState(null);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const idempotencyKeyRef = useRef(generateIdempotencyKey());

  useEffect(() => {
    idempotencyKeyRef.current = generateIdempotencyKey();
  }, [cart]);

  useEffect(() => {
    if (user) {
      setShipping((prev) => ({
        fullName: prev.fullName || user.fullName || "",
        street: prev.street || user.shippingAddress?.street || "",
        city: prev.city || user.shippingAddress?.city || "",
        postalCode: prev.postalCode || user.shippingAddress?.postalCode || "",
        country: prev.country || user.shippingAddress?.country || "Algeria",
        phone: prev.phone || user.shippingAddress?.phone || "",
      }));
    }
  }, [user]);

  const freeThreshold = Number(settings.freeShippingThreshold ?? 180);
  const standardFee = Number(settings.standardShippingCost ?? 12);
  const shippingCost = subtotal >= freeThreshold || subtotal === 0 ? 0 : standardFee;
  const total = Number((subtotal + shippingCost).toFixed(2));

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (placingOrder) return;
    setError(null);
    setPlacingOrder(true);
    try {
      const res = await ordersApi.create(
        {
          shippingAddress: shipping,
          paymentMethod,
        },
        idempotencyKeyRef.current
      );
      idempotencyKeyRef.current = generateIdempotencyKey();
      setConfirmedOrder(res.order);
      await refreshCart();
    } catch (err) {
      setError(err.message);
    } finally {
      setPlacingOrder(false);
    }
  };

  if (confirmedOrder) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-white border border-[#111111] p-8">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="w-6 h-6" />
            <span className="text-xs uppercase tracking-[0.2em] font-semibold">
              Order Confirmed
            </span>
          </div>
          <h1 className="font-display-tight text-3xl font-black uppercase mt-3">
            {confirmedOrder.orderNumber}
          </h1>
          <p className="mt-2 text-xs text-[#6b6b68]">
            Processed by backend node <code className="font-mono">{confirmedOrder.handledByServer}</code> ·
            Total charged: <strong>${confirmedOrder.total.toFixed(2)}</strong>
          </p>

          <div className="mt-6 border-t border-[#e5e5e0] pt-4 space-y-2 text-xs">
            {confirmedOrder.items.map((item) => (
              <div key={item.id} className="flex justify-between">
                <span>
                  {item.productName} ({item.size}, {item.color}) × {item.quantity}
                </span>
                <span>${item.lineTotal.toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="mt-8 flex gap-3">
            <Link
              to="/account"
              className="px-5 py-3 bg-[#111111] text-white text-xs uppercase tracking-wider"
            >
              View Order History
            </Link>
            <Link
              to="/collections"
              className="px-5 py-3 border border-[#111111] text-xs uppercase tracking-wider"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-8 py-12">
      <h1 className="font-display-tight text-4xl font-black uppercase border-b border-[#dcdcd7] pb-4">
        Shopping Bag ({cart.length})
      </h1>

      {cart.length === 0 ? (
        <div className="py-20 text-center">
          <p className="text-sm text-[#6b6b68]">Your shopping bag is currently empty.</p>
          <Link
            to="/collections"
            className="inline-block mt-5 px-6 py-3 bg-[#111111] text-white text-xs uppercase tracking-wider"
          >
            Explore Collections
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Cart Items */}
          <div className="lg:col-span-7 space-y-4">
            {cart.map((item) => (
              <div
                key={item.id}
                className="flex gap-4 p-4 bg-white border border-[#dcdcd7]"
              >
                <Link to={`/product/${item.productId}`} className="w-24 h-28 bg-[#ecece8] shrink-0">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </Link>

                <div className="flex-1 flex flex-col justify-between">
                  <div className="flex justify-between gap-4">
                    <div>
                      <Link
                        to={`/product/${item.productId}`}
                        className="text-sm font-semibold hover:underline"
                      >
                        {item.name}
                      </Link>
                      <p className="text-[11px] text-[#6b6b68] mt-0.5">
                        Size: {item.size} · Color: {item.color}
                      </p>
                    </div>
                    <p className="text-sm font-semibold">
                      ${(Number(item.price) * item.quantity).toFixed(2)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3">
                    <div className="flex items-center border border-[#d4d4ce] h-8 text-xs">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, item.quantity - 1)}
                        className="w-8 h-full hover:bg-[#f0f0ec]"
                      >
                        -
                      </button>
                      <span className="w-8 text-center">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, item.quantity + 1)}
                        className="w-8 h-full hover:bg-[#f0f0ec]"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      className="inline-flex items-center gap-1 text-xs text-[#6b6b68] hover:text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary & Checkout */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-[#111111] p-6">
              <h2 className="font-display-tight text-2xl font-black uppercase">
                Checkout
              </h2>

              <div className="mt-4 space-y-2 text-xs border-b border-[#e5e5e0] pb-4">
                <div className="flex justify-between">
                  <span className="text-[#6b6b68]">Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6b6b68]">
                    Shipping {subtotal >= freeThreshold ? `(Free over $${freeThreshold})` : ""}
                  </span>
                  <span>${shippingCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold pt-2">
                  <span>Total</span>
                  <span>${total.toFixed(2)}</span>
                </div>
              </div>

              {!isAuthenticated ? (
                <div className="mt-6 space-y-3 text-xs">
                  <p className="text-[#555]">
                    Sign in to sync your bag across load-balanced servers and complete checkout.
                  </p>
                  <Link
                    to="/login?redirect=/cart"
                    className="block w-full text-center py-3 bg-[#111111] text-white uppercase tracking-wider font-semibold"
                  >
                    Sign In To Checkout
                  </Link>
                </div>
              ) : (
                <form onSubmit={handlePlaceOrder} className="mt-5 space-y-3 text-xs">
                  {error && (
                    <div className="p-3 bg-red-50 border border-red-300 text-red-800">
                      {error}
                    </div>
                  )}
                  <input
                    required
                    placeholder="Full Name"
                    value={shipping.fullName}
                    onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                    className="w-full h-10 px-3 border border-[#d4d4ce] focus:outline-none focus:border-[#111111]"
                  />
                  <input
                    required
                    placeholder="Street Address"
                    value={shipping.street}
                    onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
                    className="w-full h-10 px-3 border border-[#d4d4ce] focus:outline-none focus:border-[#111111]"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      required
                      placeholder="City"
                      value={shipping.city}
                      onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                      className="h-10 px-3 border border-[#d4d4ce] focus:outline-none focus:border-[#111111]"
                    />
                    <input
                      placeholder="Postal Code"
                      value={shipping.postalCode}
                      onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                      className="h-10 px-3 border border-[#d4d4ce] focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      placeholder="Country"
                      value={shipping.country}
                      onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                      className="h-10 px-3 border border-[#d4d4ce] focus:outline-none focus:border-[#111111]"
                    />
                    <input
                      placeholder="Phone"
                      value={shipping.phone}
                      onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                      className="h-10 px-3 border border-[#d4d4ce] focus:outline-none focus:border-[#111111]"
                    />
                  </div>

                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full h-10 px-3 border border-[#d4d4ce] bg-white"
                  >
                    <option value="card">Credit / Debit Card</option>
                    <option value="cod">Cash on Delivery</option>
                  </select>

                  <button
                    type="submit"
                    disabled={placingOrder}
                    className="w-full h-12 bg-[#111111] text-white uppercase tracking-[0.15em] font-semibold hover:bg-black transition disabled:opacity-50"
                  >
                    {placingOrder ? "Processing Order..." : `Place Order — $${total.toFixed(2)}`}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

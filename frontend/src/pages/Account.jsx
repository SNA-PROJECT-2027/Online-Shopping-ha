import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogOut, Package } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { ordersApi } from "../services/api";

export default function Account() {
  const { user, isAuthenticated, loading, updateProfile, logout } = useAuth();
  const { showToast } = useCart();
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  const [fullName, setFullName] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      navigate("/login?redirect=/account");
    }
  }, [loading, isAuthenticated, navigate]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || "");
      setStreet(user.shippingAddress?.street || "");
      setCity(user.shippingAddress?.city || "");
      setCountry(user.shippingAddress?.country || "");
      setPhone(user.shippingAddress?.phone || "");
    }
  }, [user]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    setOrdersLoading(true);
    ordersApi
      .list()
      .then((res) => {
        if (!cancelled) setOrders(res.orders || []);
      })
      .catch((err) => {
        if (!cancelled) showToast(err.message);
      })
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        fullName,
        shippingAddress: { street, city, country, phone },
      });
      showToast("Profile updated");
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  if (loading || !user) {
    return (
      <main className="max-w-[1360px] mx-auto px-4 sm:px-8 py-16 text-xs text-[#6b6b68]">
        Loading account...
      </main>
    );
  }

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-8 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#dcdcd7]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#6b6b68]">
            {user.role} Account
          </p>
          <h1 className="font-display-tight text-4xl font-black uppercase mt-1">
            {user.fullName}
          </h1>
          <p className="text-xs text-[#555] mt-1">{user.email}</p>
        </div>

        <div className="flex items-center gap-3">
          {user.role === "admin" && (
            <Link
              to="/admin"
              className="px-4 py-2.5 bg-[#111111] text-white text-xs uppercase tracking-wider font-semibold hover:bg-black transition"
            >
              Admin Control Center →
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#111111] text-xs uppercase tracking-wider hover:bg-[#111111] hover:text-white transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Profile Form */}
        <section className="lg:col-span-4 bg-white border border-[#dcdcd7] p-6 h-fit">
          <h2 className="font-display-tight text-xl font-black uppercase">
            Profile & Shipping
          </h2>
          <form onSubmit={handleSaveProfile} className="mt-5 space-y-3 text-xs">
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name"
              className="w-full h-10 px-3 border border-[#d4d4ce]"
            />
            <input
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="Street Address"
              className="w-full h-10 px-3 border border-[#d4d4ce]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="h-10 px-3 border border-[#d4d4ce]"
              />
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Country"
                className="h-10 px-3 border border-[#d4d4ce]"
              />
            </div>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone"
              className="w-full h-10 px-3 border border-[#d4d4ce]"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 bg-[#111111] text-white uppercase tracking-wider font-semibold"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </form>
        </section>

        {/* Order History */}
        <section className="lg:col-span-8">
          <h2 className="font-display-tight text-2xl font-black uppercase mb-5">
            Order History ({orders.length})
          </h2>

          {ordersLoading ? (
            <div className="h-32 bg-[#e8e8e4] animate-pulse" />
          ) : orders.length === 0 ? (
            <div className="p-8 bg-white border border-[#dcdcd7] text-xs text-[#6b6b68]">
              You haven't placed any orders yet.{" "}
              <Link to="/collections" className="underline text-[#111111]">
                Browse collections
              </Link>
              .
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div key={order.id} className="bg-white border border-[#dcdcd7] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ecece8] text-xs">
                    <div className="flex items-center gap-2 font-semibold">
                      <Package className="w-4 h-4" />
                      <span className="font-mono">{order.orderNumber}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[10px] px-2 py-0.5 bg-[#f4f4f2] border border-[#dcdcd7]">
                        node: {order.handledByServer}
                      </span>
                      <span className="uppercase tracking-wider text-[11px] font-semibold px-2.5 py-0.5 bg-[#111111] text-white">
                        {order.status}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2 text-xs">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex justify-between">
                        <span>
                          {item.productName} ({item.size}, {item.color}) × {item.quantity}
                        </span>
                        <span>${item.lineTotal.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#ecece8] flex justify-between text-xs font-semibold">
                    <span className="text-[#6b6b68] font-normal">
                      {new Date(order.createdAt).toLocaleString()}
                    </span>
                    <span>Total: ${order.total.toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShoppingBag,
  Trash2,
  Users,
  X,
  Pencil,
} from "lucide-react";
import { adminApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { DEFAULT_SITE_SETTINGS } from "../data/data";

const IMAGE_PRESETS = [
  { label: "Men's Tee (Green)", value: "/images/catalog/men-s-t-shirt-green.jpg" },
  { label: "Men's Tee (Olive)", value: "/images/catalog/men-s-t-shirt-olive.jpg" },
  { label: "Men's Tee (Ocean)", value: "/images/catalog/men-s-t-shirt-ocean.jpg" },
  { label: "Hoodie (Purple)", value: "/images/catalog/hoodie-purple.jpg" },
  { label: "Hoodie (Red)", value: "/images/catalog/hoodie-red.jpg" },
  { label: "Women's Crewneck (Green)", value: "/images/catalog/women-s-crewneck-green.jpg" },
  { label: "Half Zip (Olive)", value: "/images/catalog/half-zip-olive.jpg" },
  { label: "Puffer Jacket (Ocean)", value: "/images/catalog/puffer-jacket-ocean.jpg" },
  { label: "Seersucker Shirt", value: "/images/prod-seersucker-shirt.jpg" },
  { label: "Women's Trench", value: "/images/prod-women-trench.jpg" },
];

const EMPTY_PRODUCT_FORM = {
  id: null,
  name: "",
  subtitle: "Essential Collection",
  description: "",
  category: "men",
  collectionTag: "Summer 2024",
  price: 99,
  stock: 25,
  image: "/images/catalog/men-s-t-shirt-green.jpg",
  sizesText: "S, M, L, XL",
  isNewThisWeek: true,
  isFeaturedHero: false,
  colors: [
    { name: "Green", hex: "#235236", image: "/images/catalog/men-s-t-shirt-green.jpg" },
  ],
};

export default function Admin() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { showToast } = useCart();
  const { setSettings: setGlobalSettings } = useSettings();

  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [siteForm, setSiteForm] = useState(DEFAULT_SITE_SETTINGS);

  // Filters
  const [productQuery, setProductQuery] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [orderQuery, setOrderQuery] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [reviewQuery, setReviewQuery] = useState("");

  // Modals / Inline Forms
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [savingProduct, setSavingProduct] = useState(false);

  const [newUserForm, setNewUserForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "customer",
  });
  const [creatingUser, setCreatingUser] = useState(false);

  const [editingReview, setEditingReview] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const isAdmin = isAuthenticated && user?.role === "admin";

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [statsRes, prodRes, ordRes, usrRes, revRes, setRes] =
        await Promise.all([
          adminApi.stats(),
          adminApi.listProducts(),
          adminApi.listOrders(),
          adminApi.listUsers(),
          adminApi.listReviews(),
          adminApi.getSettings(),
        ]);

      setStats(statsRes);
      setProducts(prodRes.items || []);
      setOrders(ordRes.orders || []);
      setUsers(usrRes.users || []);
      setReviews(revRes.reviews || []);
      if (setRes?.settings) {
        setSiteForm({ ...DEFAULT_SITE_SETTINGS, ...setRes.settings });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!authLoading && isAdmin) {
      loadAll();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, isAdmin, loadAll]);

  // --- Product Handlers ---
  const openNewProduct = () => {
    setProductForm({
      ...EMPTY_PRODUCT_FORM,
      colors: [{ name: "Green", hex: "#235236", image: "/images/catalog/men-s-t-shirt-green.jpg" }],
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (p) => {
    setProductForm({
      id: p.id,
      name: p.name,
      subtitle: p.subtitle || "",
      description: p.description || "",
      category: p.category || "men",
      collectionTag: p.collectionTag || "XIV 23-24",
      price: Number(p.price),
      stock: Number(p.stock),
      image: p.image || "",
      sizesText: (p.sizes || ["S", "M", "L", "XL"]).join(", "),
      isNewThisWeek: Boolean(p.isNewThisWeek),
      isFeaturedHero: Boolean(p.isFeaturedHero),
      colors:
        Array.isArray(p.colors) && p.colors.length > 0
          ? p.colors.map((c) => ({ ...c }))
          : [{ name: "Default", hex: "#111111", image: p.image || "" }],
    });
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const cleanSizes = productForm.sizesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const cleanColors = productForm.colors.filter((c) => c.name.trim());
      const gallery = [
        productForm.image,
        ...cleanColors.map((c) => c.image),
      ].filter((img, idx, arr) => img && arr.indexOf(img) === idx);

      const payload = {
        name: productForm.name,
        subtitle: productForm.subtitle,
        description: productForm.description,
        category: productForm.category,
        collectionTag: productForm.collectionTag,
        price: Number(productForm.price),
        stock: parseInt(productForm.stock, 10) || 0,
        image: productForm.image || cleanColors[0]?.image || "",
        gallery,
        colors: cleanColors,
        sizes: cleanSizes.length > 0 ? cleanSizes : ["S", "M", "L", "XL"],
        isNewThisWeek: productForm.isNewThisWeek,
        isFeaturedHero: productForm.isFeaturedHero,
      };

      if (productForm.id) {
        await adminApi.updateProduct(productForm.id, payload);
        showToast("Product updated");
      } else {
        await adminApi.createProduct(payload);
        showToast("Product created");
      }
      setProductModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (p) => {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    try {
      await adminApi.deleteProduct(p.id);
      showToast("Product deleted");
      await loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  // --- Order Handlers ---
  const handleOrderStatus = async (orderId, status) => {
    try {
      await adminApi.updateOrderStatus(orderId, status);
      showToast(`Order updated to ${status}`);
      await loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteOrder = async (order) => {
    if (!window.confirm(`Delete order ${order.orderNumber}?`)) return;
    try {
      await adminApi.deleteOrder(order.id);
      showToast("Order deleted");
      await loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  // --- User Handlers ---
  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreatingUser(true);
    try {
      await adminApi.createUser(newUserForm);
      setNewUserForm({ fullName: "", email: "", password: "", role: "customer" });
      showToast("User created");
      await loadAll();
    } catch (err) {
      showToast(err.message);
    } finally {
      setCreatingUser(false);
    }
  };

  const handleToggleRole = async (u, nextRole) => {
    try {
      await adminApi.updateUser(u.id, { role: nextRole });
      showToast(`Updated ${u.fullName} to ${nextRole}`);
      await loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleResetPassword = async (u) => {
    const pwd = window.prompt(`Enter new password for ${u.email} (min 6 chars):`);
    if (!pwd) return;
    try {
      await adminApi.updateUser(u.id, { newPassword: pwd });
      showToast(`Password updated for ${u.email}`);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete user ${u.email}?`)) return;
    try {
      await adminApi.deleteUser(u.id);
      showToast("User deleted");
      await loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  // --- Comment / Review Handlers ---
  const handleSaveReview = async (e) => {
    e.preventDefault();
    if (!editingReview) return;
    try {
      await adminApi.updateReview(editingReview.id, {
        authorName: editingReview.authorName,
        rating: Number(editingReview.rating),
        comment: editingReview.comment,
      });
      setEditingReview(null);
      showToast("Comment updated");
      await loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteReview = async (rev) => {
    if (!window.confirm(`Delete comment by ${rev.authorName}?`)) return;
    try {
      await adminApi.deleteReview(rev.id);
      showToast("Comment deleted");
      await loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  // --- Site Settings Handler ---
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await adminApi.updateSettings(siteForm);
      setGlobalSettings(res.settings);
      showToast("Storefront settings saved");
    } catch (err) {
      showToast(err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  if (authLoading) {
    return (
      <main className="max-w-[1360px] mx-auto px-4 sm:px-8 py-16 text-xs text-[#6b6b68]">
        Checking admin credentials...
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white border border-[#111111] p-8 text-xs space-y-4">
          <p className="uppercase tracking-[0.2em] text-[#6b6b68] text-[11px]">
            Restricted Area
          </p>
          <h1 className="font-display-tight text-3xl font-black uppercase">
            Admin Console Access
          </h1>
          <p className="text-[#555] leading-relaxed">
            Sign in with an administrator account to manage products, color variants,
            orders/commands, users, comments, and live storefront settings.
          </p>
          <div className="p-3 bg-[#f4f4f2] border border-[#dcdcd7] font-mono text-[11px]">
            Demo Admin: <strong>admin@xivvogue.com</strong> / <strong>Admin123!</strong>
          </div>
          <div className="pt-2 flex gap-3">
            <Link
              to="/login?redirect=/admin"
              className="px-5 py-3 bg-[#111111] text-white uppercase tracking-wider font-semibold"
            >
              Sign In as Admin
            </Link>
            <Link
              to="/"
              className="px-5 py-3 border border-[#111111] uppercase tracking-wider"
            >
              Return Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const filteredProducts = products.filter((p) => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      (p.collectionTag || "").toLowerCase().includes(q)
    );
  });

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== "all" && o.status !== orderStatusFilter) return false;
    const q = orderQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      (o.customerName || "").toLowerCase().includes(q) ||
      (o.customerEmail || "").toLowerCase().includes(q)
    );
  });

  const filteredUsers = users.filter((u) => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const filteredReviews = reviews.filter((r) => {
    const q = reviewQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.authorName.toLowerCase().includes(q) ||
      r.comment.toLowerCase().includes(q) ||
      r.productName.toLowerCase().includes(q)
    );
  });

  const tabs = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "products", label: `Products (${products.length})`, icon: Package },
    { id: "orders", label: `Orders (${orders.length})`, icon: ShoppingBag },
    { id: "users", label: `Users (${users.length})`, icon: Users },
    { id: "comments", label: `Comments (${reviews.length})`, icon: MessageSquare },
    { id: "settings", label: "Site Settings", icon: Settings },
  ];

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-8 py-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#dcdcd7]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#6b6b68]">
            XIV Control Center · Node {stats?.serverId || "app-server"}
          </p>
          <h1 className="font-display-tight text-4xl font-black uppercase mt-1">
            Admin Console
          </h1>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white text-xs uppercase tracking-wider transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Data
        </button>
      </div>

      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-300 text-red-900 text-xs">
          <strong>Admin API Error:</strong> {error}. Verify PostgreSQL is running and credentials
          in <code className="font-mono">backend/.env</code> are valid.
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-[#dcdcd7] pb-4">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs uppercase tracking-wider border transition ${
                active
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-white text-[#111111] border-[#d4d4ce] hover:border-[#111111]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <section className="mt-8 space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {[
              { label: "Net Revenue", value: `$${Number(stats?.kpis?.revenue || 0).toFixed(2)}` },
              { label: "Total Orders", value: stats?.kpis?.totalOrders ?? 0 },
              { label: "Units Sold", value: stats?.kpis?.totalUnitsSold ?? 0 },
              { label: "Catalog Items", value: stats?.kpis?.totalProducts ?? 0 },
              { label: "Users", value: stats?.kpis?.totalUsers ?? 0 },
              { label: "Low Stock (<=10)", value: stats?.kpis?.lowStockCount ?? 0 },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-[#dcdcd7] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#6b6b68]">
                  {kpi.label}
                </p>
                <p className="font-display-tight text-2xl font-black mt-2">{kpi.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 bg-white border border-[#dcdcd7] p-5">
              <h2 className="font-display-tight text-lg font-black uppercase">
                Order Status Breakdown
              </h2>
              <div className="mt-4 space-y-2 text-xs">
                {(stats?.ordersByStatus || []).length === 0 ? (
                  <p className="text-[#6b6b68]">No orders placed yet.</p>
                ) : (
                  stats.ordersByStatus.map((row) => (
                    <div key={row.status} className="flex justify-between py-1.5 border-b border-[#f0f0ec] last:border-0">
                      <span className="uppercase font-medium">{row.status}</span>
                      <span className="font-mono font-bold">{row.count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-8 bg-white border border-[#dcdcd7] p-5">
              <h2 className="font-display-tight text-lg font-black uppercase">
                Recent Orders
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-[#dcdcd7] text-[10px] uppercase text-[#6b6b68]">
                      <th className="py-2 pr-3">Order</th>
                      <th className="py-2 pr-3">Customer</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Node</th>
                      <th className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(stats?.recentOrders || []).map((o) => (
                      <tr key={o.id} className="border-b border-[#f2f2ee] last:border-0">
                        <td className="py-2.5 pr-3 font-mono font-semibold">{o.orderNumber}</td>
                        <td className="py-2.5 pr-3">{o.customerName}</td>
                        <td className="py-2.5 pr-3 uppercase">{o.status}</td>
                        <td className="py-2.5 pr-3 font-mono text-[11px]">{o.handledByServer}</td>
                        <td className="py-2.5 text-right font-semibold">${o.total.toFixed(2)}</td>
                      </tr>
                    ))}
                    {(stats?.recentOrders || []).length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-[#6b6b68]">
                          No recent orders yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: PRODUCTS */}
      {activeTab === "products" && (
        <section className="mt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
              placeholder="Filter products by name, category, collection..."
              className="w-full sm:w-80 h-10 px-3 bg-white border border-[#d4d4ce] text-xs focus:outline-none focus:border-[#111111]"
            />
            <button
              type="button"
              onClick={openNewProduct}
              className="inline-flex items-center gap-2 px-4 h-10 bg-[#111111] text-white text-xs uppercase tracking-wider font-semibold hover:bg-black"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </div>

          <div className="bg-white border border-[#dcdcd7] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#dcdcd7] bg-[#f8f8f6] text-[10px] uppercase tracking-wider text-[#6b6b68]">
                  <th className="p-3">Product</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Colors</th>
                  <th className="p-3">Price</th>
                  <th className="p-3">Stock</th>
                  <th className="p-3">Sold</th>
                  <th className="p-3">Flags</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="border-b border-[#efefe9] hover:bg-[#fafaf8]">
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.image}
                          alt={p.name}
                          className="w-11 h-12 object-cover border border-[#dcdcd7] bg-[#ecece8]"
                        />
                        <div>
                          <div className="font-semibold text-[#111111]">{p.name}</div>
                          <div className="text-[11px] text-[#6b6b68]">{p.subtitle}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 uppercase">
                      <div>{p.category}</div>
                      <div className="text-[10px] text-[#6b6b68]">{p.collectionTag}</div>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1">
                        {(p.colors || []).map((c) => (
                          <span
                            key={c.name}
                            title={c.name}
                            className="w-3.5 h-3.5 border border-[#c8c8c2]"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>
                    </td>
                    <td className="p-3 font-semibold">${Number(p.price).toFixed(2)}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 font-mono ${
                          p.stock <= 10 ? "bg-amber-100 text-amber-900" : "bg-[#f0f0ec]"
                        }`}
                      >
                        {p.stock}
                      </span>
                    </td>
                    <td className="p-3 font-mono">{p.sold}</td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1 text-[10px]">
                        {p.isNewThisWeek && (
                          <span className="px-1.5 py-0.5 bg-[#111111] text-white">NEW</span>
                        )}
                        {p.isFeaturedHero && (
                          <span className="px-1.5 py-0.5 border border-[#111111]">HERO</span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditProduct(p)}
                          className="p-1.5 border border-[#d4d4ce] hover:border-[#111111]"
                          title="Edit product"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="p-1.5 border border-[#d4d4ce] text-red-700 hover:border-red-700"
                          title="Delete product"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: ORDERS / COMMANDS */}
      {activeTab === "orders" && (
        <section className="mt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={orderQuery}
              onChange={(e) => setOrderQuery(e.target.value)}
              placeholder="Search orders by number, customer name, or email..."
              className="w-full sm:w-80 h-10 px-3 bg-white border border-[#d4d4ce] text-xs"
            />
            <div className="flex flex-wrap gap-1.5 text-xs">
              {["all", "pending", "confirmed", "shipped", "delivered", "cancelled"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderStatusFilter(st)}
                  className={`px-3 py-1.5 uppercase text-[11px] border ${
                    orderStatusFilter === st
                      ? "bg-[#111111] text-white border-[#111111]"
                      : "bg-white border-[#d4d4ce]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-10 bg-white border border-[#dcdcd7] text-center text-xs text-[#6b6b68]">
              No matching orders / commands found.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <div key={order.id} className="bg-white border border-[#dcdcd7] p-5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#ecece8]">
                    <div>
                      <span className="font-mono font-bold text-sm">{order.orderNumber}</span>
                      <span className="ml-3 text-[#6b6b68]">
                        {order.customerName} ({order.customerEmail})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-[10px] px-2 py-1 bg-[#f4f4f2] border border-[#dcdcd7]">
                        node: {order.handledByServer}
                      </span>
                      <select
                        value={order.status}
                        onChange={(e) => handleOrderStatus(order.id, e.target.value)}
                        aria-label={`Status for ${order.orderNumber}`}
                        className="h-8 px-2 border border-[#111111] bg-white font-semibold uppercase text-[11px]"
                      >
                        {["pending", "confirmed", "shipped", "delivered", "cancelled"].map(
                          (st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          )
                        )}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeleteOrder(order)}
                        className="p-1.5 border border-[#d4d4ce] text-red-700 hover:border-red-700"
                        title="Delete order"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-8 space-y-2">
                      {order.items.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={item.productImage}
                              alt={item.productName}
                              className="w-9 h-10 object-cover border border-[#e0e0da]"
                            />
                            <span>
                              <strong>{item.productName}</strong> ({item.size}, {item.color}) ×{" "}
                              {item.quantity}
                            </span>
                          </div>
                          <span className="font-semibold">${item.lineTotal.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="md:col-span-4 bg-[#f8f8f6] p-3 border border-[#e6e6e0] space-y-1 text-[11px]">
                      <div className="font-semibold uppercase text-[10px] text-[#6b6b68]">
                        Shipping & Totals
                      </div>
                      <div>
                        {order.shippingAddress?.fullName} — {order.shippingAddress?.street},{" "}
                        {order.shippingAddress?.city} {order.shippingAddress?.country}
                      </div>
                      <div>Payment: {order.paymentMethod}</div>
                      <div className="pt-1 font-bold text-xs flex justify-between border-t border-[#e0e0da]">
                        <span>Total</span>
                        <span>${order.total.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: USERS */}
      {activeTab === "users" && (
        <section className="mt-8 space-y-6">
          <form
            onSubmit={handleCreateUser}
            className="bg-white border border-[#dcdcd7] p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs"
          >
            <div>
              <label className="block text-[10px] uppercase text-[#6b6b68] mb-1">Full Name</label>
              <input
                required
                value={newUserForm.fullName}
                onChange={(e) => setNewUserForm({ ...newUserForm, fullName: e.target.value })}
                placeholder="Name"
                className="w-full h-10 px-3 border border-[#d4d4ce]"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-[#6b6b68] mb-1">Email</label>
              <input
                type="email"
                required
                value={newUserForm.email}
                onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                placeholder="user@xivvogue.com"
                className="w-full h-10 px-3 border border-[#d4d4ce]"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-[#6b6b68] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newUserForm.password}
                onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                placeholder="Min 6 chars"
                className="w-full h-10 px-3 border border-[#d4d4ce]"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-[#6b6b68] mb-1">Role</label>
              <select
                value={newUserForm.role}
                onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
                className="w-full h-10 px-3 border border-[#d4d4ce] bg-white"
              >
                <option value="customer">Customer</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={creatingUser}
              className="h-10 bg-[#111111] text-white uppercase tracking-wider font-semibold"
            >
              {creatingUser ? "Creating..." : "+ Create User"}
            </button>
          </form>

          <input
            type="text"
            value={userQuery}
            onChange={(e) => setUserQuery(e.target.value)}
            placeholder="Search users by name, email, or role..."
            className="w-full sm:w-80 h-10 px-3 bg-white border border-[#d4d4ce] text-xs"
          />

          <div className="bg-white border border-[#dcdcd7] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#dcdcd7] bg-[#f8f8f6] text-[10px] uppercase text-[#6b6b68]">
                  <th className="p-3">User</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Orders</th>
                  <th className="p-3">Total Spent</th>
                  <th className="p-3">Joined</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="border-b border-[#efefe9]">
                    <td className="p-3">
                      <div className="font-semibold">{u.fullName}</div>
                      <div className="text-[11px] text-[#6b6b68]">{u.email}</div>
                    </td>
                    <td className="p-3">
                      <select
                        value={u.role}
                        disabled={u.id === user.id}
                        onChange={(e) => handleToggleRole(u, e.target.value)}
                        className="h-8 px-2 border border-[#d4d4ce] bg-white uppercase text-[11px] disabled:opacity-60"
                      >
                        <option value="customer">customer</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="p-3 font-mono">{u.orderCount}</td>
                    <td className="p-3 font-semibold">${Number(u.totalSpent).toFixed(2)}</td>
                    <td className="p-3 text-[#6b6b68]">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleResetPassword(u)}
                        className="px-2.5 py-1 border border-[#d4d4ce] hover:border-[#111111]"
                      >
                        Reset Password
                      </button>
                      <button
                        type="button"
                        disabled={u.id === user.id}
                        onClick={() => handleDeleteUser(u)}
                        className="p-1.5 border border-[#d4d4ce] text-red-700 hover:border-red-700 disabled:opacity-30"
                        title="Delete user"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 5: COMMENTS / REVIEWS */}
      {activeTab === "comments" && (
        <section className="mt-8 space-y-5">
          <input
            type="text"
            value={reviewQuery}
            onChange={(e) => setReviewQuery(e.target.value)}
            placeholder="Filter comments by author, product, or text..."
            className="w-full sm:w-80 h-10 px-3 bg-white border border-[#d4d4ce] text-xs"
          />

          <div className="space-y-3">
            {filteredReviews.length === 0 ? (
              <div className="p-8 bg-white border border-[#dcdcd7] text-center text-xs text-[#6b6b68]">
                No comments found.
              </div>
            ) : (
              filteredReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white border border-[#dcdcd7] p-4 flex flex-wrap items-start justify-between gap-4 text-xs"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={rev.productImage}
                      alt={rev.productName}
                      className="w-12 h-14 object-cover border border-[#dcdcd7]"
                    />
                    <div>
                      <div className="text-[11px] text-[#6b6b68]">
                        On <strong>{rev.productName}</strong> ·{" "}
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </div>
                      <div className="mt-0.5 font-semibold">
                        {rev.authorName}{" "}
                        {rev.userEmail && (
                          <span className="font-normal text-[#6b6b68]">({rev.userEmail})</span>
                        )}{" "}
                        · {"★".repeat(rev.rating)}
                      </div>
                      <p className="mt-1.5 text-[#333]">{rev.comment}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingReview({ ...rev })}
                      className="p-1.5 border border-[#d4d4ce] hover:border-[#111111]"
                      title="Edit comment"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteReview(rev)}
                      className="p-1.5 border border-[#d4d4ce] text-red-700 hover:border-red-700"
                      title="Delete comment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* TAB 6: SITE SETTINGS */}
      {activeTab === "settings" && (
        <section className="mt-8 max-w-2xl bg-white border border-[#111111] p-6">
          <h2 className="font-display-tight text-2xl font-black uppercase">
            Live Storefront Settings
          </h2>
          <p className="text-xs text-[#6b6b68] mt-1">
            Persisted in PostgreSQL <code className="font-mono">site_settings</code> and applied
            across the storefront & checkout calculations.
          </p>

          <form onSubmit={handleSaveSettings} className="mt-6 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block uppercase text-[10px] text-[#555] mb-1">
                  Store Name
                </label>
                <input
                  value={siteForm.storeName}
                  onChange={(e) => setSiteForm({ ...siteForm, storeName: e.target.value })}
                  className="w-full h-10 px-3 border border-[#d4d4ce]"
                />
              </div>
              <div>
                <label className="block uppercase text-[10px] text-[#555] mb-1">
                  Hero CTA Label
                </label>
                <input
                  value={siteForm.heroCta}
                  onChange={(e) => setSiteForm({ ...siteForm, heroCta: e.target.value })}
                  className="w-full h-10 px-3 border border-[#d4d4ce]"
                />
              </div>
            </div>

            <div className="p-3.5 bg-[#f4f4f2] border border-[#dcdcd7] space-y-2.5">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={Boolean(siteForm.announcementEnabled)}
                  onChange={(e) =>
                    setSiteForm({ ...siteForm, announcementEnabled: e.target.checked })
                  }
                />
                Show Top Announcement Bar
              </label>
              <input
                value={siteForm.announcementText}
                onChange={(e) =>
                  setSiteForm({ ...siteForm, announcementText: e.target.value })
                }
                placeholder="Announcement message..."
                className="w-full h-10 px-3 bg-white border border-[#d4d4ce]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block uppercase text-[10px] text-[#555] mb-1">
                  Hero Headline
                </label>
                <textarea
                  rows="2"
                  value={siteForm.heroTitle}
                  onChange={(e) => setSiteForm({ ...siteForm, heroTitle: e.target.value })}
                  className="w-full p-2.5 border border-[#d4d4ce]"
                />
              </div>
              <div>
                <label className="block uppercase text-[10px] text-[#555] mb-1">
                  Hero Season Label
                </label>
                <textarea
                  rows="2"
                  value={siteForm.heroSeason}
                  onChange={(e) => setSiteForm({ ...siteForm, heroSeason: e.target.value })}
                  className="w-full p-2.5 border border-[#d4d4ce]"
                />
              </div>
            </div>

            <div>
              <label className="block uppercase text-[10px] text-[#555] mb-1">
                Approach Section Title
              </label>
              <input
                value={siteForm.approachTitle}
                onChange={(e) => setSiteForm({ ...siteForm, approachTitle: e.target.value })}
                className="w-full h-10 px-3 border border-[#d4d4ce]"
              />
            </div>

            <div>
              <label className="block uppercase text-[10px] text-[#555] mb-1">
                Approach Editorial Copy
              </label>
              <textarea
                rows="3"
                value={siteForm.approachBody}
                onChange={(e) => setSiteForm({ ...siteForm, approachBody: e.target.value })}
                className="w-full p-2.5 border border-[#d4d4ce]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block uppercase text-[10px] text-[#555] mb-1">
                  Free Shipping Over ($)
                </label>
                <input
                  type="number"
                  min="0"
                  value={siteForm.freeShippingThreshold}
                  onChange={(e) =>
                    setSiteForm({ ...siteForm, freeShippingThreshold: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 border border-[#d4d4ce]"
                />
              </div>
              <div>
                <label className="block uppercase text-[10px] text-[#555] mb-1">
                  Standard Shipping Fee ($)
                </label>
                <input
                  type="number"
                  min="0"
                  value={siteForm.standardShippingCost}
                  onChange={(e) =>
                    setSiteForm({ ...siteForm, standardShippingCost: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 border border-[#d4d4ce]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 h-11 bg-[#111111] text-white uppercase tracking-wider font-semibold hover:bg-black"
            >
              {savingSettings ? "Saving..." : "Save Storefront Settings"}
            </button>
          </form>
        </section>
      )}

      {/* PRODUCT ADD/EDIT MODAL */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#f4f4f2] border border-[#111111] p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#dcdcd7]">
              <h2 className="font-display-tight text-2xl font-black uppercase">
                {productForm.id ? "Edit Product" : "Add New Product"}
              </h2>
              <button type="button" onClick={() => setProductModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] uppercase text-[#555] mb-1">Name</label>
                  <input
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    className="w-full h-10 px-3 bg-white border border-[#d4d4ce]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-[#555] mb-1">Subtitle</label>
                  <input
                    value={productForm.subtitle}
                    onChange={(e) => setProductForm({ ...productForm, subtitle: e.target.value })}
                    className="w-full h-10 px-3 bg-white border border-[#d4d4ce]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10px] uppercase text-[#555] mb-1">Category</label>
                  <select
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    className="w-full h-10 px-2 bg-white border border-[#d4d4ce]"
                  >
                    <option value="men">Men</option>
                    <option value="women">Women</option>
                    <option value="kids">Kids</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-[#555] mb-1">Collection</label>
                  <input
                    value={productForm.collectionTag}
                    onChange={(e) =>
                      setProductForm({ ...productForm, collectionTag: e.target.value })
                    }
                    className="w-full h-10 px-3 bg-white border border-[#d4d4ce]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-[#555] mb-1">Price ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    className="w-full h-10 px-3 bg-white border border-[#d4d4ce]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-[#555] mb-1">Stock</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={productForm.stock}
                    onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                    className="w-full h-10 px-3 bg-white border border-[#d4d4ce]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase text-[#555] mb-1">Description</label>
                <textarea
                  rows="2"
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm({ ...productForm, description: e.target.value })
                  }
                  className="w-full p-2.5 bg-white border border-[#d4d4ce]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] uppercase text-[#555] mb-1">
                    Default Image Path / URL
                  </label>
                  <input
                    value={productForm.image}
                    onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                    className="w-full h-10 px-3 bg-white border border-[#d4d4ce] font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-[#555] mb-1">
                    Quick Preset Image
                  </label>
                  <select
                    value=""
                    onChange={(e) =>
                      e.target.value && setProductForm({ ...productForm, image: e.target.value })
                    }
                    className="w-full h-10 px-2 bg-white border border-[#d4d4ce]"
                  >
                    <option value="">Choose studio preset...</option>
                    {IMAGE_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase text-[#555] mb-1">
                  Sizes (comma-separated)
                </label>
                <input
                  value={productForm.sizesText}
                  onChange={(e) => setProductForm({ ...productForm, sizesText: e.target.value })}
                  className="w-full h-10 px-3 bg-white border border-[#d4d4ce]"
                />
              </div>

              {/* Color Variants Builder */}
              <div className="p-3.5 bg-white border border-[#dcdcd7] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="uppercase text-[10px] font-semibold text-[#555]">
                    Color Variants (each color switches image)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setProductForm({
                        ...productForm,
                        colors: [
                          ...productForm.colors,
                          { name: "", hex: "#224b57", image: productForm.image },
                        ],
                      })
                    }
                    className="px-2.5 py-1 border border-[#111111] text-[10px] uppercase"
                  >
                    + Add Color
                  </button>
                </div>

                {productForm.colors.map((c, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      placeholder="Name"
                      value={c.name}
                      onChange={(e) => {
                        const next = [...productForm.colors];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setProductForm({ ...productForm, colors: next });
                      }}
                      className="col-span-3 h-9 px-2 border border-[#d4d4ce]"
                    />
                    <input
                      type="color"
                      value={c.hex || "#111111"}
                      onChange={(e) => {
                        const next = [...productForm.colors];
                        next[idx] = { ...next[idx], hex: e.target.value };
                        setProductForm({ ...productForm, colors: next });
                      }}
                      className="col-span-2 h-9 p-0.5 border border-[#d4d4ce] bg-white"
                    />
                    <input
                      placeholder="/images/catalog/..."
                      value={c.image || ""}
                      onChange={(e) => {
                        const next = [...productForm.colors];
                        next[idx] = { ...next[idx], image: e.target.value };
                        setProductForm({ ...productForm, colors: next });
                      }}
                      className="col-span-6 h-9 px-2 border border-[#d4d4ce] font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setProductForm({
                          ...productForm,
                          colors: productForm.colors.filter((_, i) => i !== idx),
                        })
                      }
                      className="col-span-1 h-9 flex items-center justify-center text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={productForm.isNewThisWeek}
                    onChange={(e) =>
                      setProductForm({ ...productForm, isNewThisWeek: e.target.checked })
                    }
                  />
                  Show in "NEW THIS WEEK"
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={productForm.isFeaturedHero}
                    onChange={(e) =>
                      setProductForm({ ...productForm, isFeaturedHero: e.target.checked })
                    }
                  />
                  Featured Hero
                </label>
              </div>

              <div className="pt-3 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2.5 border border-[#111111] uppercase"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-6 py-2.5 bg-[#111111] text-white uppercase font-semibold"
                >
                  {savingProduct ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REVIEW EDIT MODAL */}
      {editingReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="w-full max-w-md bg-[#f4f4f2] border border-[#111111] p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#dcdcd7]">
              <h2 className="font-display-tight text-xl font-black uppercase">Edit Comment</h2>
              <button type="button" onClick={() => setEditingReview(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveReview} className="mt-4 space-y-3 text-xs">
              <input
                value={editingReview.authorName}
                onChange={(e) =>
                  setEditingReview({ ...editingReview, authorName: e.target.value })
                }
                placeholder="Author Name"
                className="w-full h-10 px-3 bg-white border border-[#d4d4ce]"
              />
              <select
                value={editingReview.rating}
                onChange={(e) =>
                  setEditingReview({ ...editingReview, rating: Number(e.target.value) })
                }
                className="w-full h-10 px-3 bg-white border border-[#d4d4ce]"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} Stars
                  </option>
                ))}
              </select>
              <textarea
                rows="3"
                value={editingReview.comment}
                onChange={(e) =>
                  setEditingReview({ ...editingReview, comment: e.target.value })
                }
                className="w-full p-2.5 bg-white border border-[#d4d4ce]"
              />
              <button
                type="submit"
                className="w-full h-10 bg-[#111111] text-white uppercase font-semibold"
              >
                Save Comment
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

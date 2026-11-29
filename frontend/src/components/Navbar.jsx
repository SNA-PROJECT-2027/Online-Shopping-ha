import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Heart, Menu, ShoppingBag, User, X, Server } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useSettings } from "../context/SettingsContext";
import SplitLogo from "./SplitLogo";

export default function Navbar({ onOpenTopology }) {
  const { itemCount, wishlist, toast } = useCart();
  const { isAuthenticated, user, logout, appServerId } = useAuth();
  const { t } = useLanguage();
  const { settings } = useSettings();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const navLinks = [
    { label: t.home, to: "/" },
    { label: t.collections, to: "/collections" },
    { label: t.newNav, to: "/new" },
    ...(user?.role === "admin" ? [{ label: "Admin", to: "/admin" }] : []),
  ];

  const handleLogout = async () => {
    await logout();
    setDrawerOpen(false);
    navigate("/");
  };

  return (
    <>
      {settings.announcementEnabled && settings.announcementText && (
        <div className="bg-[#111111] text-white text-[11px] tracking-[0.12em] uppercase text-center py-2 px-4">
          {settings.announcementText}
        </div>
      )}
      <header className="sticky top-0 z-40 bg-[#f4f4f2]/95 backdrop-blur-sm border-b border-[#e2e2de]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-20 flex items-center justify-between">
          {/* Left: Hamburger + Nav links */}
          <div className="flex items-center gap-6 sm:gap-8">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="p-1.5 text-[#111111] hover:opacity-60 transition"
            >
              <Menu className="w-5 h-5 stroke-[1.7]" />
            </button>

            <nav className="hidden md:flex items-center gap-7 text-[13px] tracking-wide">
              {navLinks.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`transition hover:opacity-100 ${
                      active
                        ? "font-semibold text-[#111111] underline underline-offset-4"
                        : "text-[#3a3a38] opacity-85"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Center: Geometric Split Diamond Logo */}
          <Link
            to="/"
            className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2 group"
          >
            <SplitLogo className="w-8 h-8 transition-transform group-hover:scale-105" />
          </Link>

          {/* Right: Wishlist, Cart Pill + Bag Badge, Account/Login */}
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="relative w-10 h-10 rounded-full bg-[#1a1a1a] text-white flex items-center justify-center hover:bg-black transition"
            >
              <Heart className="w-4 h-4 stroke-[1.7] -rotate-12" />
              {wishlist.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#111111] border border-[#1a1a1a] text-[10px] font-bold flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <Link
              to="/cart"
              aria-label="Cart"
              className="flex items-center group"
            >
              <span className="h-10 px-4 sm:px-5 rounded-full bg-[#1a1a1a] text-white text-[12px] font-medium tracking-wide flex items-center group-hover:bg-black transition">
                {t.cart}
              </span>
              <span className="-ml-2 w-10 h-10 rounded-full bg-white border-[3px] border-[#1a1a1a] text-[#1a1a1a] flex items-center justify-center relative">
                <ShoppingBag className="w-4 h-4 stroke-[1.8]" />
                {itemCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#111111] text-white text-[10px] font-bold flex items-center justify-center">
                    {itemCount}
                  </span>
                )}
              </span>
            </Link>

            <Link
              to={isAuthenticated ? "/account" : "/login"}
              aria-label={isAuthenticated ? "Account" : "Sign In"}
              title={isAuthenticated ? user?.fullName : "Sign In"}
              className="relative w-10 h-10 rounded-full bg-[#1a1a1a] text-white flex items-center justify-center hover:bg-black transition"
            >
              {isAuthenticated && user?.fullName ? (
                <span className="text-[11px] font-semibold tracking-wider uppercase">
                  {user.fullName
                    .split(" ")
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join("")}
                </span>
              ) : (
                <User className="w-4 h-4 stroke-[1.7]" />
              )}
              {isAuthenticated && (
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#f4f4f2]" />
              )}
            </Link>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#111111] text-white px-4 py-3 text-xs tracking-wide shadow-lg border border-white/10">
          {toast}
        </div>
      )}

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] bg-[#f4f4f2] h-full border-r border-[#d4d4cf] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-6 border-b border-[#dcdcd7]">
                <div className="flex items-center gap-2.5">
                  <SplitLogo className="w-6 h-6" />
                  <span className="font-display-tight text-lg font-black tracking-tight">
                    XIV VOGUE
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="p-1 hover:opacity-60"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-6 space-y-1">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#6b6b68] mb-2">
                  Navigation
                </p>
                {[
                  { label: "Home", to: "/" },
                  { label: "New This Week", to: "/new" },
                  { label: "Collections 23-24", to: "/collections" },
                  { label: "Men", to: "/collections?category=men" },
                  { label: "Women", to: "/collections?category=women" },
                  { label: "Kids", to: "/collections?category=kids" },
                  { label: `Wishlist (${wishlist.length})`, to: "/wishlist" },
                  { label: `Cart (${itemCount})`, to: "/cart" },
                ].map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setDrawerOpen(false)}
                    className="block py-2 text-sm font-medium text-[#111111] hover:translate-x-1 transition-transform"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>

              <div className="mt-6 pt-5 border-t border-[#dcdcd7] space-y-2">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#6b6b68]">
                  Account
                </p>
                {isAuthenticated ? (
                  <>
                    <p className="text-xs text-[#444]">
                      Signed in as <strong>{user?.fullName}</strong>
                    </p>
                    <Link
                      to="/account"
                      onClick={() => setDrawerOpen(false)}
                      className="block py-1.5 text-sm font-medium underline underline-offset-4"
                    >
                      Profile & Order History
                    </Link>
                    {user?.role === "admin" && (
                      <Link
                        to="/admin"
                        onClick={() => setDrawerOpen(false)}
                        className="block py-1.5 text-sm font-bold text-[#111111] underline underline-offset-4"
                      >
                        Admin Control Center
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="text-sm text-red-700 hover:underline pt-1"
                    >
                      Sign Out
                    </button>
                  </>
                ) : (
                  <div className="flex gap-3 pt-1">
                    <Link
                      to="/login"
                      onClick={() => setDrawerOpen(false)}
                      className="px-4 py-2 bg-[#111111] text-white text-xs uppercase tracking-wider"
                    >
                      Login
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setDrawerOpen(false)}
                      className="px-4 py-2 border border-[#111111] text-xs uppercase tracking-wider"
                    >
                      Register
                    </Link>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                if (onOpenTopology) onOpenTopology();
              }}
              className="flex items-center justify-between px-3 py-2.5 bg-[#eaeae6] border border-[#d6d6d0] text-left hover:bg-[#e1e1dc] transition"
            >
              <div className="flex items-center gap-2 text-xs font-mono">
                <Server className="w-3.5 h-3.5" />
                <span>{appServerId || "app-server"}</span>
              </div>
              <span className="text-[10px] uppercase tracking-wider text-[#555]">
                Topology →
              </span>
            </button>
          </aside>
        </div>
      )}
    </>
  );
}

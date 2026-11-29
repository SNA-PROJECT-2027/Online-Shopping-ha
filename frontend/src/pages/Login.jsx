import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import SplitLogo from "../components/SplitLogo";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(redirect);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    setEmail("customer@xivvogue.com");
    setPassword("Customer123!");
  };

  return (
    <main className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white border border-[#111111] p-8">
        <div className="flex items-center justify-between pb-6 border-b border-[#e5e5e0]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#6b6b68]">
              XIV Member Access
            </p>
            <h1 className="font-display-tight text-3xl font-black uppercase mt-1">
              Sign In
            </h1>
          </div>
          <SplitLogo className="w-8 h-8" />
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-red-50 border border-red-300 text-red-800">
              {error}
            </div>
          )}

          <div>
            <label className="block uppercase tracking-wider text-[11px] text-[#555] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full h-11 px-3 border border-[#d4d4ce] focus:outline-none focus:border-[#111111]"
            />
          </div>

          <div>
            <label className="block uppercase tracking-wider text-[11px] text-[#555] mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 px-3 border border-[#d4d4ce] focus:outline-none focus:border-[#111111]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 bg-[#111111] text-white uppercase tracking-[0.16em] font-semibold flex items-center justify-between px-5 hover:bg-black transition disabled:opacity-50"
          >
            <span>{submitting ? "Signing In..." : "Sign In"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 space-y-2">
          <div className="p-3 bg-[#f4f4f2] border border-[#dcdcd7] text-[11px] flex items-center justify-between gap-2">
            <div>
              <p className="font-semibold">Demo Customer</p>
              <p className="font-mono text-[#555]">customer@xivvogue.com / Customer123!</p>
            </div>
            <button
              type="button"
              onClick={fillDemo}
              className="px-2.5 py-1.5 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white transition shrink-0"
            >
              Use Customer
            </button>
          </div>
          <div className="p-3 bg-[#f4f4f2] border border-[#dcdcd7] text-[11px] flex items-center justify-between gap-2">
            <div>
              <p className="font-semibold">Demo Admin</p>
              <p className="font-mono text-[#555]">admin@xivvogue.com / Admin123!</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEmail("admin@xivvogue.com");
                setPassword("Admin123!");
              }}
              className="px-2.5 py-1.5 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white transition shrink-0"
            >
              Use Admin
            </button>
          </div>
        </div>

        <p className="mt-6 text-xs text-center text-[#6b6b68]">
          New to XIV?{" "}
          <Link
            to={`/register${redirect !== "/" ? `?redirect=${encodeURIComponent(redirect)}` : ""}`}
            className="text-[#111111] font-semibold underline underline-offset-4"
          >
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}

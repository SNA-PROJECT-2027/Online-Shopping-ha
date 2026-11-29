import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import SplitLogo from "../components/SplitLogo";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(fullName, email, password);
      navigate(redirect);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white border border-[#111111] p-8">
        <div className="flex items-center justify-between pb-6 border-b border-[#e5e5e0]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#6b6b68]">
              Join XIV Atelier
            </p>
            <h1 className="font-display-tight text-3xl font-black uppercase mt-1">
              Create Account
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
              Full Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Rayane Meziti"
              className="w-full h-11 px-3 border border-[#d4d4ce] focus:outline-none focus:border-[#111111]"
            />
          </div>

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
              Password (min 6 characters)
            </label>
            <input
              type="password"
              required
              minLength={6}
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
            <span>{submitting ? "Creating Account..." : "Register"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="mt-6 text-xs text-center text-[#6b6b68]">
          Already have an account?{" "}
          <Link
            to="/login"
            className="text-[#111111] font-semibold underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}

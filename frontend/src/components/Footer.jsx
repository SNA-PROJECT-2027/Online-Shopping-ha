import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import SplitLogo from "./SplitLogo";

export default function Footer({ onOpenTopology }) {
  const { language, changeLanguage, t } = useLanguage();
  const { appServerId } = useAuth();

  return (
    <footer className="bg-[#f0f0ed] border-t border-[#e0e0da] mt-20">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-8 pt-16 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 items-start">
          {/* Left column: INFO & LANGUAGES matching Image 5 */}
          <div className="md:col-span-4 space-y-10">
            <div>
              <p className="text-[10px] tracking-[0.18em] text-[#7a7a76] uppercase mb-3">
                {t.info}
              </p>
              <ul className="space-y-1 text-[11px] tracking-[0.08em] text-[#3a3a38] uppercase">
                <li>
                  <Link to="/collections" className="hover:text-black transition">
                    PRICING /
                  </Link>
                </li>
                <li>
                  <a href="/#approach" className="hover:text-black transition">
                    ABOUT /
                  </a>
                </li>
                <li>
                  <Link to="/account" className="hover:text-black transition">
                    CONTACTS
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[10px] tracking-[0.18em] text-[#7a7a76] uppercase mb-3">
                {t.languages}
              </p>
              <ul className="space-y-1 text-[11px] tracking-[0.08em] uppercase">
                {["ENG", "ESP", "SVE"].map((code, idx) => (
                  <li key={code}>
                    <button
                      type="button"
                      onClick={() => changeLanguage(code)}
                      className={`transition ${
                        language === code
                          ? "font-bold text-[#111111] underline underline-offset-4"
                          : "text-[#6b6b68] hover:text-[#111111]"
                      }`}
                    >
                      {code}
                      {idx < 2 ? " /" : ""}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Center column: TECHNOLOGIES / VR / XIV / QR */}
          <div className="md:col-span-5 flex flex-col items-start">
            <p className="text-[10px] tracking-[0.18em] text-[#7a7a76] uppercase mb-4">
              {t.technologies}
            </p>
            <div className="relative flex items-start gap-6">
              <div className="select-none">
                <div className="relative flex items-center">
                  <span className="font-display-tight text-5xl sm:text-6xl font-black text-[#e1e1dc] leading-none">
                    VR
                  </span>
                  <div className="absolute left-1 top-1/2 -translate-y-1/2">
                    <SplitLogo className="w-10 h-10" />
                  </div>
                </div>
                <div className="font-display-tight text-5xl sm:text-6xl font-black text-[#181818] leading-[0.88] mt-1">
                  XIV
                </div>
                <div className="font-display-tight text-5xl sm:text-6xl font-black text-[#181818] leading-[0.88] mt-1">
                  QR
                </div>
              </div>

              <div className="pt-8 text-[11px] text-[#6b6b68] flex items-center gap-3">
                <span>{t.nfc}</span>
                <span className="text-xl font-light text-[#b5b5af]">/</span>
              </div>
            </div>
          </div>

          <div className="md:col-span-3 flex md:justify-end">
            <button
              type="button"
              onClick={onOpenTopology}
              className="text-[11px] font-mono px-3 py-2 border border-[#d6d6d0] bg-white/70 hover:bg-white transition text-[#444]"
            >
              Node: {appServerId || "app-server-1"} · Inspect LB
            </button>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-16 pt-6 border-t border-[#e4e4df] flex flex-col sm:flex-row items-center justify-between gap-4 text-[10px] tracking-wider text-[#8a8a85]">
          <span>XIV · ELEGANT VOGUE</span>
          <span>© 2024 — copyright</span>
          <Link to="/collections" className="hover:text-[#111111]">
            privacy
          </Link>
        </div>
      </div>
    </footer>
  );
}

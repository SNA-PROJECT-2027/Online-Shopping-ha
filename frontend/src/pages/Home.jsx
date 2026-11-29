import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import { productsApi } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useSettings } from "../context/SettingsContext";
import { FALLBACK_PRODUCTS } from "../data/data";
import ItemCard from "../components/ItemCard";

const HERO_SLIDES = [
  {
    title: "NEW\nCOLLECTION",
    season: "Summer\n2024",
    leftImage: "/images/hero-look-1.jpg",
    leftAlt: "Summer 2024 Tailored Ivory Knit & Trousers",
    leftLink: "/collections?collection=Summer%202024",
    rightImage: "/images/hero-look-2.jpg",
    rightAlt: "Summer 2024 Embroidered Black Tee",
    rightLink: "/collections?category=men",
  },
  {
    title: "XIV\nATELIER",
    season: "Archive\n23-24",
    leftImage: "/images/prod-women-trench.jpg",
    leftAlt: "Cropped Wool Blend Trench",
    leftLink: "/collections?category=women",
    rightImage: "/images/lookbook-arch.jpg",
    rightAlt: "Architectural Coat Editorial",
    rightLink: "/collections?collection=XIV%2023-24",
  },
];

export default function Home() {
  const { t, language } = useLanguage();
  const { settings } = useSettings();
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [newWeekCount, setNewWeekCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [heroIndex, setHeroIndex] = useState(0);
  const [newWeekPage, setNewWeekPage] = useState(0);

  // XIV Collections filter/sort controls
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortOrder, setSortOrder] = useState("default");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(3);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    productsApi
      .list({ limit: 50 })
      .then((res) => {
        if (!cancelled) {
          setProducts(res.items || []);
          setNewWeekCount(res.newThisWeekCount || 0);
          setApiError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setProducts(FALLBACK_PRODUCTS);
          setNewWeekCount(
            FALLBACK_PRODUCTS.filter((p) => p.isNewThisWeek).length
          );
          setApiError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const newThisWeekItems = useMemo(
    () => products.filter((p) => p.isNewThisWeek),
    [products]
  );

  const newWeekPages = Math.max(Math.ceil(newThisWeekItems.length / 4), 1);
  const visibleNewWeek = newThisWeekItems.slice(
    newWeekPage * 4,
    newWeekPage * 4 + 4
  );

  const collectionItems = useMemo(() => {
    let list = [...products];

    if (selectedCategory !== "all") {
      list = list.filter((p) => p.category === selectedCategory);
    }
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.subtitle || "").toLowerCase().includes(q)
      );
    }
    if (selectedSize) {
      list = list.filter(
        (p) => Array.isArray(p.sizes) && p.sizes.includes(selectedSize)
      );
    }
    if (maxPrice !== "" && !Number.isNaN(Number(maxPrice))) {
      list = list.filter((p) => Number(p.price) <= Number(maxPrice));
    }

    if (sortOrder === "price_asc") {
      list.sort((a, b) => a.price - b.price);
    } else if (sortOrder === "price_desc") {
      list.sort((a, b) => b.price - a.price);
    }

    return list;
  }, [products, selectedCategory, searchTerm, selectedSize, maxPrice, sortOrder]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/collections?search=${encodeURIComponent(searchTerm.trim())}`);
    } else {
      navigate("/collections");
    }
  };

  const slide = HERO_SLIDES[heroIndex];

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-8 pt-6 pb-8">
      {/* Top Category Links + Search Bar (Image 1) */}
      <section className="max-w-sm">
        <div className="flex flex-col space-y-0.5 text-[12px] tracking-[0.06em] uppercase text-[#30302e]">
          <Link to="/collections?category=men" className="hover:font-semibold w-fit">
            {t.men}
          </Link>
          <Link to="/collections?category=women" className="hover:font-semibold w-fit">
            {t.women}
          </Link>
          <Link to="/collections?category=kids" className="hover:font-semibold w-fit">
            {t.kids}
          </Link>
        </div>

        <form onSubmit={handleSearchSubmit} className="mt-4 relative">
          <Search className="w-4 h-4 text-[#4a4a47] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full h-11 bg-[#dfdfdc] pl-10 pr-4 text-xs text-[#111111] placeholder:text-right placeholder:text-[#787873] focus:outline-none focus:ring-1 focus:ring-[#111111]"
          />
        </form>
      </section>

      {apiError && (
        <div className="mt-6 p-3.5 bg-amber-50 border border-amber-300 text-amber-900 text-xs">
          <strong>Database offline (showing catalog preview):</strong> {apiError}. Update your
          PostgreSQL password in <code className="font-mono">backend/.env</code> and restart{" "}
          <code className="font-mono">npm run dev</code> for live database persistence.
        </div>
      )}

      {/* Hero Section (Image 1) */}
      <section className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-4 flex flex-col justify-between py-2">
          <div>
            <h1 className="font-display-tight text-[42px] sm:text-[52px] font-black uppercase text-[#111111] whitespace-pre-line">
              {heroIndex === 0
                ? language === "ENG" && settings.heroTitle
                  ? settings.heroTitle
                  : t.newCollection.replace(" ", "\n")
                : slide.title}
            </h1>
            <p className="mt-3 text-sm text-[#575753] whitespace-pre-line leading-snug">
              {heroIndex === 0
                ? language === "ENG" && settings.heroSeason
                  ? settings.heroSeason
                  : t.summerYear
                : slide.season}
            </p>
          </div>

          <div className="mt-10 lg:mt-0 flex items-center gap-4">
            <Link
              to="/collections"
              className="flex-1 max-w-[230px] h-11 px-5 bg-[#e0e0dc] hover:bg-[#111111] hover:text-white transition flex items-center justify-between text-xs font-medium tracking-wide"
            >
              <span>
                {language === "ENG" && settings.heroCta ? settings.heroCta : t.goToShop}
              </span>
              <ArrowRight className="w-4 h-4 stroke-[1.6]" />
            </Link>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous hero slide"
                onClick={() =>
                  setHeroIndex((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                }
                className="w-10 h-10 border border-[#ccccca] bg-transparent hover:bg-[#111111] hover:text-white transition flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next hero slide"
                onClick={() => setHeroIndex((i) => (i + 1) % HERO_SLIDES.length)}
                className="w-10 h-10 border border-[#ccccca] bg-transparent hover:bg-[#111111] hover:text-white transition flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <Link
            to={slide.leftLink}
            className="block aspect-[4/4.3] bg-[#ecece8] border border-[#dcdcd6] overflow-hidden group"
          >
            <img
              src={slide.leftImage}
              alt={slide.leftAlt}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
            />
          </Link>
          <Link
            to={slide.rightLink}
            className="block aspect-[4/4.3] bg-[#ecece8] border border-[#dcdcd6] overflow-hidden group"
          >
            <img
              src={slide.rightImage}
              alt={slide.rightAlt}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
            />
          </Link>
        </div>
      </section>

      {/* NEW THIS WEEK Section (Image 2) */}
      <section className="mt-24">
        <div className="flex items-end justify-between mb-6">
          <div className="flex items-start gap-1">
            <h2 className="font-display-tight text-3xl sm:text-4xl font-black uppercase">
              {t.newThisWeek.split(" ").slice(0, 1).join(" ")}
              <br />
              {t.newThisWeek.split(" ").slice(1).join(" ")}
            </h2>
            <span className="text-sm font-bold text-[#1428a0] mt-1">
              ({newWeekCount || newThisWeekItems.length})
            </span>
          </div>

          <Link
            to="/new"
            className="text-xs text-[#6b6b68] hover:text-[#111111] transition"
          >
            {t.seeAll}
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="aspect-[4/4.4] bg-[#e6e6e2] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {visibleNewWeek.map((product) => (
              <ItemCard key={product.id} product={product} />
            ))}
          </div>
        )}

        <div className="mt-8 flex items-center justify-center gap-2.5">
          <button
            type="button"
            aria-label="Previous new items"
            disabled={newWeekPage === 0}
            onClick={() => setNewWeekPage((p) => Math.max(0, p - 1))}
            className="w-10 h-10 border border-[#ccccca] flex items-center justify-center hover:bg-[#111111] hover:text-white transition disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next new items"
            disabled={newWeekPage + 1 >= newWeekPages}
            onClick={() => setNewWeekPage((p) => Math.min(newWeekPages - 1, p + 1))}
            className="w-10 h-10 border border-[#ccccca] flex items-center justify-center hover:bg-[#111111] hover:text-white transition disabled:opacity-35"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* XIV COLLECTIONS 23-24 Section (Image 2 & 3) */}
      <section className="mt-24">
        <h2 className="font-display-tight text-3xl sm:text-4xl font-black uppercase">
          XIV
          <br />
          COLLECTIONS
          <br />
          23-24
        </h2>

        <div className="mt-6 pb-4 border-b border-[#d8d8d2] flex flex-wrap items-end justify-between gap-4">
          {/* Left category tabs */}
          <div className="flex items-center gap-6 text-xs">
            {[
              { id: "all", label: t.all },
              { id: "men", label: "Men" },
              { id: "women", label: "Women" },
              { id: "kids", label: "KID" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(tab.id);
                  setVisibleLimit(6);
                }}
                className={`transition ${
                  selectedCategory === tab.id
                    ? "font-semibold text-[#111111]"
                    : "text-[#8a8a85] hover:text-[#111111]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Right Filters(+) and Sorts(-) */}
          <div className="flex items-start gap-8 text-xs">
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              className="font-medium text-[#111111] hover:underline"
            >
              {t.filters}({filtersOpen ? "-" : "+"})
            </button>

            <div className="text-right">
              <div className="font-medium text-[#111111]">{t.sorts}(-)</div>
              <div className="mt-1 flex flex-col items-end space-y-0.5 text-[11px] text-[#7a7a75]">
                <button
                  type="button"
                  onClick={() => setSortOrder("price_asc")}
                  className={sortOrder === "price_asc" ? "text-[#111111] font-semibold" : ""}
                >
                  {t.lessToMore}
                </button>
                <button
                  type="button"
                  onClick={() => setSortOrder("price_desc")}
                  className={sortOrder === "price_desc" ? "text-[#111111] font-semibold" : ""}
                >
                  {t.moreToLess}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Expandable Filters Bar */}
        {filtersOpen && (
          <div className="py-4 px-4 bg-[#ecece8] border-b border-[#d8d8d2] flex flex-wrap items-center gap-6 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#6b6b68] uppercase text-[11px]">Size:</span>
              {["", "XS", "S", "M", "L", "XL"].map((sz) => (
                <button
                  key={sz || "ALL"}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className={`px-2.5 py-1 border ${
                    selectedSize === sz
                      ? "bg-[#111111] text-white border-[#111111]"
                      : "bg-white border-[#d4d4ce]"
                  }`}
                >
                  {sz || "All"}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="home-max-price" className="text-[#6b6b68] uppercase text-[11px]">
                Max Price ($):
              </label>
              <input
                id="home-max-price"
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Any"
                className="w-24 px-2.5 py-1 bg-white border border-[#d4d4ce] text-xs"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedCategory("all");
                setSelectedSize("");
                setMaxPrice("");
                setSortOrder("default");
              }}
              className="ml-auto underline text-[#555] hover:text-black"
            >
              Reset
            </button>
          </div>
        )}

        {/* 3-Column Collection Grid */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {collectionItems.slice(0, visibleLimit).map((product) => (
            <ItemCard key={product.id} product={product} />
          ))}
        </div>

        {collectionItems.length === 0 && !loading && (
          <p className="text-center text-sm text-[#6b6b68] py-12">
            No items match your current filter.
          </p>
        )}

        {visibleLimit < collectionItems.length && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + 3)}
              className="flex flex-col items-center text-xs text-[#6b6b68] hover:text-[#111111] transition"
            >
              <span>{t.moreBtn}</span>
              <ChevronDown className="w-4 h-4 mt-0.5" />
            </button>
          </div>
        )}
      </section>

      {/* OUR APPROACH TO FASHION DESIGN + Staggered Editorial Strip (Images 3 & 4) */}
      <section id="approach" className="mt-28">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl sm:text-4xl font-light tracking-[0.06em] uppercase text-[#111111]">
            {language === "ENG" && settings.approachTitle
              ? settings.approachTitle
              : t.approachTitle}
          </h2>
          <p className="mt-4 text-xs sm:text-sm text-[#555551] leading-relaxed">
            {language === "ENG" && settings.approachBody
              ? settings.approachBody
              : t.approachBody}
          </p>
        </div>

        <div className="mt-16 grid grid-cols-2 lg:grid-cols-4 gap-6 items-start">
          <div className="aspect-[3/4] overflow-hidden border border-[#dcdcd6] bg-[#e9e9e5]">
            <img
              src="/images/lookbook-arch.jpg"
              alt="Architectural tailoring"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="aspect-[3/4] overflow-hidden border border-[#dcdcd6] bg-[#e9e9e5] lg:mt-10">
            <img
              src="/images/Casual Jacket.png"
              alt="Crafted outerwear"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="aspect-[3/4] overflow-hidden border border-[#dcdcd6] bg-[#e9e9e5]">
            <img
              src="/images/hero-look-1.jpg"
              alt="Minimalist essentials"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="aspect-[3/4] overflow-hidden border border-[#dcdcd6] bg-[#e9e9e5] lg:mt-10">
            <img
              src="/images/prod-women-trench.jpg"
              alt="Atelier coat finish"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>
    </main>
  );
}

import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { productsApi } from "../services/api";
import { filterFallbackProducts } from "../data/data";
import ItemCard from "../components/ItemCard";

export default function Collections({ onlyNew = false }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = searchParams.get("category") || "all";
  const initialSearch = searchParams.get("search") || "";
  const initialCollection = searchParams.get("collection") || "";

  const [category, setCategory] = useState(initialCat);
  const [search, setSearch] = useState(initialSearch);
  const [collection, setCollection] = useState(initialCollection);
  const [sort, setSort] = useState("newest");
  const [size, setSize] = useState("");
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    setCategory(searchParams.get("category") || "all");
    setSearch(searchParams.get("search") || "");
    setCollection(searchParams.get("collection") || "");
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    productsApi
      .list({
        category: category === "all" ? undefined : category,
        search: search || undefined,
        collection: collection || undefined,
        isNew: onlyNew ? "true" : undefined,
        size: size || undefined,
        sort: sort === "default" ? undefined : sort,
        limit: 50,
      })
      .then((res) => {
        if (!cancelled) {
          setItems(res.items || []);
          setTotal(res.total || 0);
          setApiError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const fallback = filterFallbackProducts({
            category,
            collection,
            search,
            isNew: onlyNew,
            size,
            sort,
          });
          setItems(fallback);
          setTotal(fallback.length);
          setApiError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [category, search, collection, onlyNew, size, sort]);

  const updateCategory = (cat) => {
    setCategory(cat);
    const next = new URLSearchParams(searchParams);
    if (cat === "all") next.delete("category");
    else next.set("category", cat);
    setSearchParams(next);
  };

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#dcdcd7]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#6b6b68]">
            {onlyNew ? "Weekly Drop" : collection || "XIV Archive & Current Season"}
          </p>
          <h1 className="font-display-tight text-4xl sm:text-5xl font-black uppercase mt-2">
            {onlyNew ? "NEW THIS WEEK" : "COLLECTIONS"} ({total})
          </h1>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#6b6b68] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pieces..."
            className="w-full h-11 bg-[#e3e3e0] pl-10 pr-4 text-xs focus:outline-none focus:ring-1 focus:ring-[#111111]"
          />
        </div>
      </div>

      {/* Filters bar */}
      {apiError && (
        <div className="mt-4 p-3.5 bg-amber-50 border border-amber-300 text-amber-900 text-xs">
          <strong>Database offline (showing catalog preview):</strong> {apiError}. Update your
          PostgreSQL password in <code className="font-mono">backend/.env</code> for live database persistence.
        </div>
      )}
      <div className="py-4 flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e5e0] text-xs">
        <div className="flex items-center gap-5">
          {[
            { id: "all", label: "(ALL)" },
            { id: "men", label: "Men" },
            { id: "women", label: "Women" },
            { id: "kids", label: "Kids" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => updateCategory(tab.id)}
              className={
                category === tab.id
                  ? "font-bold text-[#111111] underline underline-offset-4"
                  : "text-[#7a7a75] hover:text-[#111111]"
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <select
            value={size}
            onChange={(e) => setSize(e.target.value)}
            aria-label="Filter by size"
            className="bg-white border border-[#d4d4ce] px-3 py-1.5 text-xs"
          >
            <option value="">All Sizes</option>
            {["XS", "S", "M", "L", "XL"].map((s) => (
              <option key={s} value={s}>
                Size {s}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
            className="bg-white border border-[#d4d4ce] px-3 py-1.5 text-xs"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Less to more ($)</option>
            <option value="price_desc">More to Less ($)</option>
            <option value="popular">Most Popular</option>
          </select>

          {collection && (
            <button
              type="button"
              onClick={() => {
                setCollection("");
                const next = new URLSearchParams(searchParams);
                next.delete("collection");
                setSearchParams(next);
              }}
              className="underline text-[#555]"
            >
              Clear "{collection}"
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="aspect-[4/4.4] bg-[#e5e5e1] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="py-20 text-center text-sm text-[#6b6b68]">
          No garments found matching your filters.
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">
          {items.map((product) => (
            <ItemCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </main>
  );
}

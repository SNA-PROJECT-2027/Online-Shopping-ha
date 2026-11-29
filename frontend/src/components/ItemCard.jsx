import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, Plus } from "lucide-react";
import { useCart } from "../context/CartContext";

export default function ItemCard({ product }) {
  const { addToCart, isWishlisted, toggleWishlist } = useCart();
  const colors = Array.isArray(product.colors) ? product.colors : [];
  const [activeColorIdx, setActiveColorIdx] = useState(0);

  const activeColor = colors[activeColorIdx] || null;
  const displayImage = activeColor?.image || product.image;
  const wishlisted = isWishlisted(product.id);

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[4/4.4] bg-[#ecece9] border border-[#deded8] overflow-hidden">
        <Link
          to={`/product/${product.id}${activeColor ? `?color=${encodeURIComponent(activeColor.name)}` : ""}`}
          className="block w-full h-full"
        >
          <img
            src={displayImage}
            alt={`${product.name}${activeColor ? ` in ${activeColor.name}` : ""}`}
            loading="lazy"
            className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Subtle Wishlist toggle */}
        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={wishlisted ? "Remove from wishlist" : "Save to wishlist"}
          className={`absolute top-2.5 right-2.5 w-8 h-8 flex items-center justify-center transition ${
            wishlisted
              ? "bg-[#111111] text-white"
              : "bg-white/80 text-[#111111] opacity-0 group-hover:opacity-100 hover:bg-[#111111] hover:text-white"
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${wishlisted ? "fill-current" : ""}`} />
        </button>

        {/* Bottom-center quick-add '+' */}
        <button
          type="button"
          onClick={() =>
            addToCart(product, {
              color: activeColor?.name || "Default",
              image: displayImage,
            })
          }
          disabled={product.stock <= 0}
          aria-label={`Quick add ${product.name}`}
          title={
            product.stock > 0
              ? `Quick add ${activeColor ? activeColor.name : ""}`
              : "Out of stock"
          }
          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-8 h-8 bg-[#e7e7e4]/90 backdrop-blur-sm border border-[#d2d2cc] text-[#111111] flex items-center justify-center hover:bg-[#111111] hover:text-white transition disabled:opacity-40"
        >
          <Plus className="w-4 h-4 stroke-[1.7]" />
        </button>
      </div>

      {/* Metadata + interactive color switcher */}
      <div className="pt-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#6b6b68]">
          <span className="truncate">
            {product.subtitle || product.category}
            {activeColor ? ` · ${activeColor.name}` : ""}
          </span>

          {colors.length > 0 && (
            <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Color options">
              {colors.slice(0, 5).map((c, idx) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setActiveColorIdx(idx)}
                  title={`Color: ${c.name}`}
                  aria-label={`Select color ${c.name}`}
                  className={`w-3 h-3 border transition ${
                    idx === activeColorIdx
                      ? "ring-1 ring-[#111111] ring-offset-1 ring-offset-[#f4f4f2] border-[#111111]"
                      : "border-[#c9c9c3] opacity-80 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
              {colors.length > 5 && <span>+{colors.length - 5}</span>}
            </div>
          )}
        </div>

        <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[13px]">
          <Link
            to={`/product/${product.id}${activeColor ? `?color=${encodeURIComponent(activeColor.name)}` : ""}`}
            className="font-medium text-[#111111] hover:underline truncate"
          >
            {product.name}
          </Link>
          <span className="font-medium text-[#111111] shrink-0">
            ${Number(product.price).toFixed(0)}
          </span>
        </div>
      </div>
    </article>
  );
}

import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Heart, Star } from "lucide-react";
import { productsApi } from "../services/api";
import { FALLBACK_PRODUCTS } from "../data/data";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

export default function ProductDetail() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const requestedColor = searchParams.get("color");
  const { addToCart, isWishlisted, toggleWishlist, showToast } = useCart();
  const { isAuthenticated } = useAuth();

  const [product, setProduct] = useState(null);
  const [selectedImage, setSelectedImage] = useState("");
  const [selectedSize, setSelectedSize] = useState("M");
  const [selectedColor, setSelectedColor] = useState("Default");
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Review form
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    productsApi
      .get(id)
      .then((res) => {
        if (!cancelled) {
          const p = res.product;
          const initialColorObj =
            p.colors?.find(
              (c) => c.name.toLowerCase() === String(requestedColor || "").toLowerCase()
            ) || p.colors?.[0];
          setProduct(p);
          setSelectedImage(initialColorObj?.image || p.image);
          setSelectedSize(p.sizes?.[0] || "M");
          setSelectedColor(initialColorObj?.name || "Default");
          setError(null);
          productsApi.incrementView(p.id).catch(() => {});
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const fallback = FALLBACK_PRODUCTS.find(
            (p) => String(p.id) === String(id) || p.slug === String(id)
          );
          if (fallback) {
            const initialColorObj =
              fallback.colors?.find(
                (c) => c.name.toLowerCase() === String(requestedColor || "").toLowerCase()
              ) || fallback.colors?.[0];
            setProduct(fallback);
            setSelectedImage(initialColorObj?.image || fallback.image);
            setSelectedSize(fallback.sizes?.[0] || "M");
            setSelectedColor(initialColorObj?.name || "Default");
            setError(null);
          } else {
            setError(err.message);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmittingReview(true);
    try {
      const res = await productsApi.addReview(product.id, { rating, comment });
      setProduct((prev) => ({
        ...prev,
        reviews: [res.review, ...(prev.reviews || [])],
        reviewCount: (prev.reviewCount || 0) + 1,
      }));
      setComment("");
      showToast("Review published");
    } catch (err) {
      showToast(err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-[1360px] mx-auto px-4 sm:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="aspect-[4/4.6] bg-[#e6e6e2] animate-pulse" />
          <div className="space-y-4">
            <div className="h-10 bg-[#e6e6e2] w-2/3 animate-pulse" />
            <div className="h-6 bg-[#e6e6e2] w-1/4 animate-pulse" />
            <div className="h-32 bg-[#e6e6e2] animate-pulse" />
          </div>
        </div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="max-w-[1360px] mx-auto px-4 sm:px-8 py-20 text-center">
        <p className="text-sm text-[#6b6b68]">{error || "Product not found."}</p>
        <Link to="/collections" className="inline-block mt-4 underline text-xs">
          Return to Collections
        </Link>
      </main>
    );
  }

  const gallery = [product.image, ...(product.gallery || [])].filter(
    (img, idx, arr) => img && arr.indexOf(img) === idx
  );
  const wishlisted = isWishlisted(product.id);

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-8 py-10">
      <Link
        to="/collections"
        className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-[#5a5a56] hover:text-[#111111] mb-8"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Collections
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Product Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/4.5] bg-[#ecece8] border border-[#dcdcd6] overflow-hidden">
            <img
              src={selectedImage || product.image}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>

          {gallery.length > 1 && (
            <div className="grid grid-cols-5 gap-3">
              {gallery.map((img) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => {
                    setSelectedImage(img);
                    const matched = product.colors?.find((c) => c.image === img);
                    if (matched) setSelectedColor(matched.name);
                  }}
                  className={`aspect-square border overflow-hidden ${
                    selectedImage === img ? "border-[#111111] ring-1 ring-[#111111]" : "border-[#dcdcd6] opacity-75 hover:opacity-100"
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Info & Controls */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="border-b border-[#dcdcd7] pb-6">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-[#6b6b68]">
              <span>
                {product.category} · {product.collectionTag}
              </span>
              <span>{product.stock > 0 ? `${product.stock} in stock` : "Sold out"}</span>
            </div>

            <h1 className="font-display-tight text-3xl sm:text-4xl font-black uppercase mt-2">
              {product.name}
            </h1>
            <p className="text-xs text-[#6b6b68] mt-1">{product.subtitle}</p>
            <p className="text-2xl font-semibold mt-4">${Number(product.price).toFixed(2)}</p>
          </div>

          <p className="mt-6 text-sm text-[#444440] leading-relaxed">
            {product.description}
          </p>

          {/* Colors */}
          {product.colors?.length > 0 && (
            <div className="mt-6">
              <p className="text-[11px] uppercase tracking-wider text-[#6b6b68] mb-2">
                Color: <strong className="text-[#111111]">{selectedColor}</strong>
              </p>
              <div className="flex items-center gap-2.5">
                {product.colors.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => {
                      setSelectedColor(c.name);
                      if (c.image) setSelectedImage(c.image);
                    }}
                    title={c.name}
                    className={`w-7 h-7 border transition ${
                      selectedColor === c.name
                        ? "ring-2 ring-[#111111] ring-offset-2 ring-offset-[#f4f4f2]"
                        : "border-[#cfcfc9]"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Sizes */}
          <div className="mt-6">
            <p className="text-[11px] uppercase tracking-wider text-[#6b6b68] mb-2">
              Size
            </p>
            <div className="flex flex-wrap gap-2">
              {(product.sizes || ["S", "M", "L", "XL"]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className={`min-w-[46px] h-10 px-3 text-xs font-medium border transition ${
                    selectedSize === sz
                      ? "bg-[#111111] text-white border-[#111111]"
                      : "bg-white border-[#d4d4ce] hover:border-[#111111]"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="mt-8 flex items-center gap-3">
            <div className="flex items-center border border-[#cfcfc9] bg-white h-12">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-10 h-full hover:bg-[#ecece8]"
              >
                -
              </button>
              <span className="w-10 text-center text-xs font-medium">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(product.stock || 10, q + 1))}
                className="w-10 h-full hover:bg-[#ecece8]"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() =>
                addToCart(product, {
                  size: selectedSize,
                  color: selectedColor,
                  quantity,
                })
              }
              className="flex-1 h-12 bg-[#111111] text-white text-xs uppercase tracking-[0.15em] font-semibold hover:bg-black transition disabled:opacity-40"
            >
              {product.stock > 0 ? "Add To Cart" : "Out Of Stock"}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              aria-label="Toggle wishlist"
              className={`w-12 h-12 border flex items-center justify-center transition ${
                wishlisted
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-white border-[#cfcfc9] hover:border-[#111111]"
              }`}
            >
              <Heart className={`w-4 h-4 ${wishlisted ? "fill-current" : ""}`} />
            </button>
          </div>

          {/* Stats strip */}
          <div className="mt-8 grid grid-cols-3 border border-[#dcdcd7] bg-white/60 text-center py-3 text-xs">
            <div>
              <div className="font-semibold">{product.views}</div>
              <div className="text-[10px] uppercase text-[#6b6b68]">Views</div>
            </div>
            <div className="border-x border-[#dcdcd7]">
              <div className="font-semibold">{product.sold}</div>
              <div className="text-[10px] uppercase text-[#6b6b68]">Sold</div>
            </div>
            <div>
              <div className="font-semibold">
                {product.ratingAverage ? `${product.ratingAverage} / 5` : "New"}
              </div>
              <div className="text-[10px] uppercase text-[#6b6b68]">
                Reviews ({product.reviews?.length || 0})
              </div>
            </div>
          </div>

          {/* Reviews */}
          <section className="mt-10 pt-8 border-t border-[#dcdcd7]">
            <h2 className="font-display-tight text-xl font-black uppercase">
              Customer Reviews
            </h2>

            {isAuthenticated ? (
              <form onSubmit={handleReviewSubmit} className="mt-4 space-y-3 bg-white p-4 border border-[#dcdcd7]">
                <div className="flex items-center gap-2 text-xs">
                  <span>Rating:</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-0.5"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          star <= rating ? "fill-[#111111] text-[#111111]" : "text-[#ccc]"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  rows="2"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your impression of fit and fabric..."
                  className="w-full p-2.5 border border-[#dcdcd7] text-xs focus:outline-none focus:border-[#111111]"
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-4 py-2 bg-[#111111] text-white text-xs uppercase tracking-wider"
                >
                  {submittingReview ? "Posting..." : "Submit Review"}
                </button>
              </form>
            ) : (
              <p className="mt-3 text-xs text-[#6b6b68]">
                <Link to="/login" className="underline text-[#111111]">
                  Sign in
                </Link>{" "}
                to leave a verified review.
              </p>
            )}

            <div className="mt-4 space-y-3">
              {(!product.reviews || product.reviews.length === 0) && (
                <p className="text-xs text-[#6b6b68]">No reviews yet for this piece.</p>
              )}
              {(product.reviews || []).map((rev) => (
                <div key={rev.id} className="p-3.5 bg-white/80 border border-[#e0e0da] text-xs">
                  <div className="flex items-center justify-between">
                    <strong>{rev.authorName}</strong>
                    <span>{"★".repeat(rev.rating)}</span>
                  </div>
                  <p className="mt-1.5 text-[#4a4a47]">{rev.comment}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

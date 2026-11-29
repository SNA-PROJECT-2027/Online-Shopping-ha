import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import ItemCard from "../components/ItemCard";

export default function Wishlist() {
  const { wishlist } = useCart();

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-8 py-12">
      <div className="pb-6 border-b border-[#dcdcd7]">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#6b6b68]">
          Saved Pieces
        </p>
        <h1 className="font-display-tight text-4xl font-black uppercase mt-1">
          Wishlist ({wishlist.length})
        </h1>
      </div>

      {wishlist.length === 0 ? (
        <div className="py-20 text-center text-sm text-[#6b6b68]">
          <p>No saved items yet.</p>
          <Link
            to="/collections"
            className="inline-block mt-4 px-6 py-3 bg-[#111111] text-white text-xs uppercase tracking-wider"
          >
            Discover New Arrivals
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">
          {wishlist.map((product) => (
            <ItemCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </main>
  );
}

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { cartApi, wishlistApi } from "../services/api";
import { useAuth } from "./AuthContext";

const GUEST_CART_KEY = "xiv_guest_cart";
const GUEST_WISHLIST_KEY = "xiv_guest_wishlist";

export const CartContext = createContext();

function readGuestJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export const CartProvider = ({ children }) => {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [cart, setCart] = useState(() => readGuestJson(GUEST_CART_KEY, []));
  const [wishlist, setWishlist] = useState(() =>
    readGuestJson(GUEST_WISHLIST_KEY, [])
  );
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      setCart(readGuestJson(GUEST_CART_KEY, []));
      setWishlist(readGuestJson(GUEST_WISHLIST_KEY, []));
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const guestItems = readGuestJson(GUEST_CART_KEY, []);
        let cartRes;
        if (guestItems.length > 0) {
          cartRes = await cartApi.sync(guestItems);
          localStorage.removeItem(GUEST_CART_KEY);
        } else {
          cartRes = await cartApi.get();
        }
        const wishRes = await wishlistApi.get();
        if (!cancelled) {
          setCart(cartRes.items || []);
          setWishlist(wishRes.items || []);
        }
      } catch {
        // Keep current state if backend temporarily unreachable
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, authLoading]);

  const persistGuestCart = (next) => {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
    setCart(next);
  };

  const addToCart = async (product, options = {}) => {
    const size = options.size || (product.sizes && product.sizes[0]) || "M";
    const color =
      options.color ||
      (product.colors && product.colors[0]?.name) ||
      "Default";
    const matchedColor = Array.isArray(product.colors)
      ? product.colors.find((c) => c.name === color)
      : null;
    const variantImage = options.image || matchedColor?.image || product.image;
    const quantity = Math.max(options.quantity || 1, 1);

    if (isAuthenticated) {
      try {
        const res = await cartApi.add({
          productId: product.id,
          size,
          color,
          quantity,
        });
        setCart(res.items || []);
        showToast(`Added ${product.name} (${size}) to cart`);
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const existingIndex = cart.findIndex(
      (item) =>
        item.productId === product.id &&
        item.size === size &&
        item.color === color
    );

    let next;
    if (existingIndex > -1) {
      next = cart.map((item, idx) =>
        idx === existingIndex
          ? {
              ...item,
              quantity: item.quantity + quantity,
              lineTotal: Number(((item.quantity + quantity) * item.price).toFixed(2)),
            }
          : item
      );
    } else {
      next = [
        ...cart,
        {
          id: `${product.id}-${size}-${color}`,
          productId: product.id,
          slug: product.slug,
          name: product.name,
          subtitle: product.subtitle,
          image: variantImage,
          price: Number(product.price),
          stock: product.stock,
          size,
          color,
          quantity,
          lineTotal: Number((Number(product.price) * quantity).toFixed(2)),
        },
      ];
    }

    persistGuestCart(next);
    showToast(`Added ${product.name} (${size}) to cart`);
  };

  const updateQty = async (itemId, nextQty) => {
    if (isAuthenticated) {
      const res = await cartApi.update(itemId, nextQty);
      setCart(res.items || []);
      return;
    }

    if (nextQty <= 0) {
      persistGuestCart(cart.filter((item) => item.id !== itemId));
      return;
    }

    persistGuestCart(
      cart.map((item) =>
        item.id === itemId
          ? {
              ...item,
              quantity: nextQty,
              lineTotal: Number((nextQty * item.price).toFixed(2)),
            }
          : item
      )
    );
  };

  const removeFromCart = async (itemId) => {
    if (isAuthenticated) {
      const res = await cartApi.remove(itemId);
      setCart(res.items || []);
      return;
    }
    persistGuestCart(cart.filter((item) => item.id !== itemId));
  };

  const clearCart = async () => {
    if (isAuthenticated) {
      await cartApi.clear();
      setCart([]);
      return;
    }
    localStorage.removeItem(GUEST_CART_KEY);
    setCart([]);
  };

  const refreshCart = async () => {
    if (!isAuthenticated) return;
    const res = await cartApi.get();
    setCart(res.items || []);
  };

  const isWishlisted = (productId) =>
    wishlist.some((item) => item.id === productId);

  const toggleWishlist = async (product) => {
    if (isAuthenticated) {
      try {
        const res = await wishlistApi.toggle(product.id);
        setWishlist(res.items || []);
        showToast(
          res.wishlisted
            ? `Saved ${product.name} to wishlist`
            : `Removed ${product.name} from wishlist`
        );
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const exists = wishlist.some((item) => item.id === product.id);
    const next = exists
      ? wishlist.filter((item) => item.id !== product.id)
      : [product, ...wishlist];
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
    setWishlist(next);
    showToast(
      exists
        ? `Removed ${product.name} from wishlist`
        : `Saved ${product.name} to wishlist`
    );
  };

  const itemCount = cart.reduce((acc, item) => acc + (item.quantity || 0), 0);
  const subtotal = Number(
    cart
      .reduce((acc, item) => acc + Number(item.price) * (item.quantity || 0), 0)
      .toFixed(2)
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        itemCount,
        subtotal,
        wishlist,
        toast,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        refreshCart,
        isWishlisted,
        toggleWishlist,
        showToast,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart() {
  return useContext(CartContext);
}

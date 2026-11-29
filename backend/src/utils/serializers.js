function serializeUser(row) {
  if (!row) return null;
  const role = row.role || (row.is_admin ? "admin" : "customer");
  return {
    id: row.id,
    username: row.username || row.email,
    fullName: row.full_name,
    email: row.email,
    role,
    preferredLanguage: row.preferred_language || "ENG",
    shippingAddress: row.shipping_address || {},
    createdAt: row.created_at,
  };
}

function serializeProduct(row, reviews = null) {
  const numericPrice = Number(row.price || 0);
  const priceCents =
    row.price_cents !== undefined && row.price_cents !== null && Number(row.price_cents) > 0
      ? Number(row.price_cents)
      : Math.round(numericPrice * 100);
  const price =
    numericPrice > 0 || priceCents === 0
      ? numericPrice
      : Number((priceCents / 100).toFixed(2));

  const product = {
    id: row.id,
    slug: row.slug,
    name: row.name,
    subtitle: row.subtitle,
    description: row.description,
    category: row.category,
    collectionTag: row.collection_tag,
    price,
    priceCents,
    image: row.image,
    gallery: Array.isArray(row.gallery) ? row.gallery : [],
    colors: Array.isArray(row.colors) ? row.colors : [],
    sizes: Array.isArray(row.sizes) ? row.sizes : ["S", "M", "L", "XL"],
    stock: Number(row.stock),
    initialStock:
      row.initial_stock !== undefined && row.initial_stock !== null
        ? Number(row.initial_stock)
        : Number(row.stock),
    isNewThisWeek: Boolean(row.is_new_this_week),
    isFeaturedHero: Boolean(row.is_featured_hero),
    views: row.views || 0,
    sold: row.sold || 0,
    reviewCount:
      row.review_count !== undefined
        ? Number(row.review_count)
        : Array.isArray(reviews)
        ? reviews.length
        : 0,
    ratingAverage:
      row.rating_average !== undefined && row.rating_average !== null
        ? Number(Number(row.rating_average).toFixed(1))
        : null,
    createdAt: row.created_at,
  };

  if (reviews !== null) {
    product.reviews = reviews.map((r) => ({
      id: r.id,
      authorName: r.author_name,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
    }));
  }

  return product;
}

function resolveVariantImage(colors, colorName, fallbackImage) {
  if (!Array.isArray(colors) || !colorName) return fallbackImage;
  const match = colors.find(
    (c) => String(c?.name || "").toLowerCase() === String(colorName).toLowerCase()
  );
  return match?.image || fallbackImage;
}

function serializeCartItem(row) {
  const numericPrice = Number(row.price || 0);
  const price =
    numericPrice > 0 || !row.price_cents
      ? numericPrice
      : Number((Number(row.price_cents) / 100).toFixed(2));
  return {
    id: row.id,
    productId: row.product_id,
    slug: row.slug,
    name: row.name,
    subtitle: row.subtitle,
    image: resolveVariantImage(row.colors, row.color, row.image),
    price,
    stock: Number(row.stock),
    size: row.size,
    color: row.color,
    quantity: row.quantity,
    lineTotal: Number((price * row.quantity).toFixed(2)),
  };
}

function serializeOrder(row, items = []) {
  const totalCents =
    row.total_cents !== undefined && row.total_cents !== null
      ? Number(row.total_cents)
      : Math.round(Number(row.subtotal || row.total || 0) * 100);
  const rawSubtotal = Number(row.subtotal || 0);
  const shippingCost = Number(row.shipping_cost || 0);
  const rawTotal = Number(row.total || 0);
  const subtotal =
    rawSubtotal > 0 || totalCents === 0
      ? rawSubtotal
      : Number((totalCents / 100).toFixed(2));
  const total =
    rawTotal > 0 || totalCents === 0
      ? rawTotal
      : Number((subtotal + shippingCost).toFixed(2));

  return {
    id: Number(row.id),
    orderNumber: row.order_number,
    idempotencyKey: row.idempotency_key || null,
    status: String(row.status || "confirmed").toLowerCase(),
    subtotal,
    shippingCost,
    total,
    totalCents,
    shippingAddress: row.shipping_address || {},
    paymentMethod: row.payment_method,
    handledByServer: row.handled_by_server,
    createdAt: row.created_at,
    items: items.map((item) => {
      const rawUnit = Number(item.unit_price || 0);
      const unitPriceCents =
        item.unit_price_cents !== undefined && item.unit_price_cents !== null && Number(item.unit_price_cents) > 0
          ? Number(item.unit_price_cents)
          : Math.round(rawUnit * 100);
      const unitPrice =
        rawUnit > 0 || unitPriceCents === 0
          ? rawUnit
          : Number((unitPriceCents / 100).toFixed(2));
      return {
        id: Number(item.id),
        productId: item.product_id,
        productName: item.product_name,
        productImage: item.product_image,
        size: item.size,
        color: item.color,
        unitPrice,
        unitPriceCents,
        quantity: item.quantity,
        lineTotal: Number((unitPrice * item.quantity).toFixed(2)),
      };
    }),
  };
}

module.exports = {
  resolveVariantImage,
  serializeUser,
  serializeProduct,
  serializeCartItem,
  serializeOrder,
};

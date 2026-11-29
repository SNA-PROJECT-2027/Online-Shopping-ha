const TOKEN_KEY = "xiv_auth_token";

let lastServerId = null;
const serverListeners = new Set();

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function subscribeServerHeader(listener) {
  serverListeners.add(listener);
  if (lastServerId) listener(lastServerId);
  return () => serverListeners.delete(listener);
}

function notifyServer(serverId) {
  if (!serverId) return;
  lastServerId = serverId;
  serverListeners.forEach((fn) => fn(serverId));
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const serverHeader = res.headers.get("X-App-Server") || res.headers.get("X-Backend-Server");
  if (serverHeader) notifyServer(serverHeader);

  const text = await res.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!res.ok) {
    const err = new Error(data.error || data.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  if (data.serverId) notifyServer(data.serverId);
  return data;
}

export const authApi = {
  register: (payload) =>
    request("/api/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) =>
    request("/api/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  me: () => request("/api/auth/me"),
  updateMe: (payload) =>
    request("/api/auth/me", { method: "PUT", body: JSON.stringify(payload) }),
  logout: () => request("/api/auth/logout", { method: "POST" }),
};

export const productsApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        qs.set(k, String(v));
      }
    });
    const query = qs.toString();
    return request(`/api/products${query ? `?${query}` : ""}`);
  },
  collections: () => request("/api/collections"),
  get: (id) => request(`/api/products/${id}`),
  incrementView: (id) => request(`/api/products/${id}/view`, { method: "POST" }),
  addReview: (id, payload) =>
    request(`/api/products/${id}/reviews`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const cartApi = {
  get: () => request("/api/cart"),
  add: (payload) =>
    request("/api/cart", { method: "POST", body: JSON.stringify(payload) }),
  update: (itemId, quantity) =>
    request(`/api/cart/${itemId}`, {
      method: "PUT",
      body: JSON.stringify({ quantity }),
    }),
  remove: (itemId) => request(`/api/cart/${itemId}`, { method: "DELETE" }),
  clear: () => request("/api/cart", { method: "DELETE" }),
  sync: (items) =>
    request("/api/cart/sync", { method: "POST", body: JSON.stringify({ items }) }),
};

export const wishlistApi = {
  get: () => request("/api/wishlist"),
  toggle: (productId) =>
    request(`/api/wishlist/${productId}`, { method: "POST" }),
  remove: (productId) =>
    request(`/api/wishlist/${productId}`, { method: "DELETE" }),
};

export const ordersApi = {
  create: (payload, idempotencyKey) =>
    request("/api/orders", {
      method: "POST",
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
      body: JSON.stringify(payload),
    }),
  list: () => request("/api/orders"),
  get: (id) => request(`/api/orders/${id}`),
};

export const systemApi = {
  health: () => request("/api/health"),
  topology: () => request("/api/topology"),
};

export const settingsApi = {
  get: () => request("/api/settings"),
};

export const adminApi = {
  stats: () => request("/api/admin/stats"),
  listProducts: () => request("/api/admin/products"),
  createProduct: (payload) =>
    request("/api/admin/products", { method: "POST", body: JSON.stringify(payload) }),
  updateProduct: (id, payload) =>
    request(`/api/admin/products/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteProduct: (id) => request(`/api/admin/products/${id}`, { method: "DELETE" }),
  listOrders: () => request("/api/admin/orders"),
  updateOrderStatus: (id, status) =>
    request(`/api/admin/orders/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  deleteOrder: (id) => request(`/api/admin/orders/${id}`, { method: "DELETE" }),
  listUsers: () => request("/api/admin/users"),
  createUser: (payload) =>
    request("/api/admin/users", { method: "POST", body: JSON.stringify(payload) }),
  updateUser: (id, payload) =>
    request(`/api/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteUser: (id) => request(`/api/admin/users/${id}`, { method: "DELETE" }),
  listReviews: () => request("/api/admin/reviews"),
  updateReview: (id, payload) =>
    request(`/api/admin/reviews/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteReview: (id) => request(`/api/admin/reviews/${id}`, { method: "DELETE" }),
  getSettings: () => request("/api/admin/settings"),
  updateSettings: (payload) =>
    request("/api/admin/settings", { method: "PUT", body: JSON.stringify(payload) }),
};

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const app = require("../src/app");
const { signToken } = require("../src/middleware/auth");

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test("GET /health/live and GET /api/ping return 200 and X-App-Server header", async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/health/live`);
    assert.equal(res.status, 200);
    assert.ok(res.headers.get("x-app-server"));
    assert.equal(res.headers.get("cache-control"), "no-store");
    const data = await res.json();
    assert.equal(data.status, "alive");

    const pingRes = await fetch(`${baseUrl}/api/ping`);
    assert.equal(pingRes.status, 200);
    assert.ok(pingRes.headers.get("x-app-server"));
    const pingData = await pingRes.json();
    assert.equal(pingData.ok, true);
    assert.ok(pingData.serverId);
  } finally {
    server.close();
  }
});

test("POST /api/login alias validates input", async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
  } finally {
    server.close();
  }
});

test("Protected endpoints reject unauthenticated requests with 401", async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    for (const [method, path] of [
      ["GET", "/api/auth/me"],
      ["GET", "/api/cart"],
      ["GET", "/api/wishlist"],
      ["GET", "/api/orders"],
      ["POST", "/api/orders"],
      ["GET", "/api/admin/overview"],
      ["GET", "/api/admin/stats"],
      ["GET", "/api/admin/users"],
      ["GET", "/api/admin/orders"],
      ["GET", "/api/admin/reviews"],
      ["GET", "/api/admin/settings"],
    ]) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 401, `${method} ${path} should return 401`);
    }
  } finally {
    server.close();
  }
});

test("Admin endpoints reject customer JWT with 403", async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const customerToken = signToken({
      id: 99,
      email: "c@test.com",
      role: "customer",
      full_name: "Customer",
    });

    const res = await fetch(`${baseUrl}/api/products`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${customerToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Test Tee", price: 50 }),
    });
    assert.equal(res.status, 403);

    for (const [method, path] of [
      ["GET", "/api/admin/overview"],
      ["GET", "/api/admin/stats"],
      ["GET", "/api/admin/products"],
      ["GET", "/api/admin/orders"],
      ["GET", "/api/admin/users"],
      ["GET", "/api/admin/reviews"],
      ["PUT", "/api/admin/settings"],
    ]) {
      const adminRes = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${customerToken}`,
          "Content-Type": "application/json",
        },
      });
      assert.equal(adminRes.status, 403, `${method} ${path} should return 403`);
    }
  } finally {
    server.close();
  }
});

test("Unknown API routes return structured 404 with serverId", async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/non-existent`);
    assert.equal(res.status, 404);
    const data = await res.json();
    assert.equal(data.error, "Endpoint not found");
    assert.ok(data.serverId);
  } finally {
    server.close();
  }
});

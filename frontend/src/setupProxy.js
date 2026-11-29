const { createProxyMiddleware } = require("http-proxy-middleware");

module.exports = function (app) {
  const target = process.env.BACKEND_PROXY_TARGET || "http://localhost:3000";

  app.use(
    createProxyMiddleware({
      target,
      changeOrigin: true,
      pathFilter: ["/api", "/health"],
    })
  );
};

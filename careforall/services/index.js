// services/gateway/index.js
const express = require("express");
const path = require("path");
const { createProxyMiddleware } = require("http-proxy-middleware");

const app = express();

// Backend targets (container hostnames used in docker-compose)
const PLEDGE = process.env.PLEDGE_URL || "http://pledge:4001";
const PAYMENT = process.env.PAYMENT_URL || "http://payment:4002";
const TOTALS = process.env.TOTALS_URL || "http://totals:4003";
const CAMPAIGN = process.env.CAMPAIGN_URL || "http://campaign:4004";

// Serve static frontend from ./static
app.use("/", express.static(path.join(__dirname, "static")));

// Proxy /api/pledges -> pledge service
app.use(
  "/api/pledges",
  createProxyMiddleware({
    target: PLEDGE,
    changeOrigin: true,
    pathRewrite: { "^/api/pledges": "/api/pledges" },
  })
);

// Proxy payments (webhook)
app.use(
  "/api/payments",
  createProxyMiddleware({
    target: PAYMENT,
    changeOrigin: true,
    pathRewrite: { "^/api/payments": "/api/payments" },
  })
);

// Proxy totals endpoints
app.use(
  "/api/campaigns",
  createProxyMiddleware({
    target: TOTALS,
    changeOrigin: true,
    pathRewrite: { "^/api/campaigns": "/api/campaigns" },
  })
);

// Optional admin proxies
app.use(
  "/admin",
  createProxyMiddleware({
    target: CAMPAIGN,
    changeOrigin: true,
  })
);

app.get("/health", (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log("gateway listening", PORT));

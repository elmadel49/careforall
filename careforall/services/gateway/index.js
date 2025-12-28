const express = require('express');
const path = require('path');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();

// helper to create proxy with optional path rewrite
function mkProxy(target, rewrite) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite: rewrite || undefined,
    onProxyReq: (proxyReq, req, res) => {
      // forward idempotency header if present
      try {
        const key = req.headers['idempotency-key'] || req.headers['Idempotency-Key'];
        if (key) proxyReq.setHeader('Idempotency-Key', key);
      } catch(e){}
      console.log('[GATEWAY] proxy', req.method, req.originalUrl, '->', target + (rewrite ? ' (rewritten)' : ''));
    },
    logLevel: 'warn'
  });
}

// Register API proxies BEFORE static
app.use('/api/pledges', mkProxy(process.env.PLEDGE_URL || 'http://pledge:4001'));
app.use('/api/payments', mkProxy(process.env.PAYMENT_URL || 'http://payment:4002', {
  '^/api/payments/webhook': '/internal/payment/webhook' // rewrite only webhook path
}));
app.use('/api/campaigns', mkProxy(process.env.TOTALS_URL || 'http://totals:4003'));
app.use('/admin', mkProxy(process.env.CAMPAIGN_URL || 'http://campaign:4004'));

// serve static UI after API proxies
app.use('/', express.static(path.join(__dirname, 'static')));

app.get('/health', (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log('gateway listening', PORT));

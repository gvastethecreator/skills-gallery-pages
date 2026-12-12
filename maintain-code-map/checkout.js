/* Sample data adapted from code-map-skill/examples/checkout-api/codemap.json

MIT License

Copyright (c) 2026 Cristian

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
const modules = {
  "catalog": {"type": "service", "path": "services/catalog/index.ts", "symbol": "getProduct", "tests": []},
  "checkout-api": {"type": "interface", "path": "apps/checkout/api/server.ts", "symbol": "createServer", "tests": ["apps/checkout/api/server.test.ts"]},
  "edge-gateway": {"type": "interface", "path": "apps/checkout/gateway.ts", "symbol": "handleRequest", "tests": ["apps/checkout/gateway.test.ts"]},
  "orders": {"type": "service", "path": "services/orders/store.ts", "symbol": "placeOrder", "tests": []},
  "payments": {"type": "service", "path": "services/payments/charge.ts", "symbol": "chargeCard", "tests": ["services/payments/charge.test.ts"]},
  "postgres": {"type": "database", "path": "infra/postgres/schema.sql", "symbol": "orders", "tests": []},
  "pricing": {"type": "service", "path": "services/pricing/index.ts", "symbol": "quote", "tests": []},
  "stripe": {"type": "external", "path": "node_modules/stripe", "symbol": "charges.create", "tests": []},
};

const edges = [
  {"from": "catalog", "to": "postgres", "type": "reads", "path": "services/catalog/index.ts", "symbol": "selectProduct"},
  {"from": "checkout-api", "to": "catalog", "type": "calls", "path": "apps/checkout/api/catalog.ts", "symbol": "loadProduct"},
  {"from": "checkout-api", "to": "orders", "type": "calls", "path": "apps/checkout/api/orders.ts", "symbol": "commitOrder"},
  {"from": "checkout-api", "to": "payments", "type": "calls", "path": "apps/checkout/api/pay.ts", "symbol": "takePayment"},
  {"from": "checkout-api", "to": "pricing", "type": "calls", "path": "apps/checkout/api/quote.ts", "symbol": "priceCart"},
  {"from": "edge-gateway", "to": "checkout-api", "type": "calls", "path": "apps/checkout/gateway.ts", "symbol": "proxyCheckout"},
  {"from": "orders", "to": "postgres", "type": "writes", "path": "services/orders/store.ts", "symbol": "insertOrder"},
  {"from": "payments", "to": "stripe", "type": "calls", "path": "services/payments/charge.ts", "symbol": "createCharge"},
  {"from": "pricing", "to": "postgres", "type": "reads", "path": "services/pricing/index.ts", "symbol": "selectPrice"},
];

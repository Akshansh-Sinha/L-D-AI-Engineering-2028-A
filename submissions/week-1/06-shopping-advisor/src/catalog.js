import { products as defaults } from "./data.js";

const norm = (s) => String(s).toLowerCase().replace(/\s+/g, " ").trim();
export const ramGB = (p) => (p.ram ? parseInt(p.ram, 10) : null);
const view = (p) => ({ ...p, inStock: p.stock > 0 });

// Exact name first; otherwise partial matches (may be several -> ambiguous).
export function searchProduct(name, data = defaults) {
  const n = norm(name);
  if (!n) return { found: false, message: "No product name given." };
  let hits = data.filter((p) => norm(p.name) === n);
  if (!hits.length) hits = data.filter((p) => norm(p.name).includes(n) || n.includes(norm(p.name)));
  if (!hits.length) return { found: false, message: `No product matching "${name}".` };
  return { found: true, ambiguous: hits.length > 1, products: hits.map(view) };
}

// maxPrice is inclusive. Out-of-stock items are returned WITH stock metadata.
export function filterProducts({ category, maxPrice, minRamGB }, data = defaults) {
  const c = norm(category);
  const rows = data.filter(
    (p) =>
      norm(p.category) === c &&
      (maxPrice === undefined || p.price <= maxPrice) &&
      (minRamGB === undefined || (ramGB(p) !== null && ramGB(p) >= minRamGB)),
  );
  return { count: rows.length, products: rows.map(view) };
}

export function checkStock(name, data = defaults) {
  const r = searchProduct(name, data);
  if (!r.found) return r;
  return {
    found: true,
    ambiguous: r.ambiguous,
    products: r.products.map((p) => ({ name: p.name, stock: p.stock, available: p.stock > 0 })),
  };
}

// Bonus: combined price of selected items and optional budget check.
export function bundlePrice(items, budget, data = defaults) {
  const lines = [];
  for (const { name, quantity } of items) {
    const r = searchProduct(name, data);
    if (!r.found || r.ambiguous) return { ok: false, message: `Cannot resolve a single product for "${name}".` };
    const p = r.products[0];
    if (p.stock < quantity) return { ok: false, message: `${p.name}: only ${p.stock} in stock, ${quantity} requested.` };
    lines.push({ name: p.name, quantity, unitPrice: p.price, subtotal: p.price * quantity });
  }
  const total = lines.reduce((s, l) => s + l.subtotal, 0);
  const out = { ok: true, lines, total };
  if (budget !== undefined) Object.assign(out, { budget, withinBudget: total <= budget, difference: budget - total });
  return out;
}

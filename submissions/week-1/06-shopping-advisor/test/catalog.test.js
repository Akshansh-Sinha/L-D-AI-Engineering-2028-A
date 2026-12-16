import test from "node:test";
import assert from "node:assert/strict";
import { searchProduct, filterProducts, checkStock, bundlePrice } from "../src/catalog.js";
import { customTools } from "../src/tools.js";

const names = (r) => r.products.map((p) => p.name);

test("existing, partial and unknown product", () => {
  assert.equal(searchProduct("macbook air").products[0].price, 90000);
  assert.equal(searchProduct("Dell").products[0].name, "Dell Inspiron");
  assert.equal(searchProduct("iPhone").found, false);
});
test("laptops <= 60000 includes price equal to budget and out-of-stock Dell", () => {
  const r = filterProducts({ category: "laptop", maxPrice: 60000 });
  assert.deepEqual(names(r), ["Lenovo IdeaPad", "ASUS Vivobook", "Dell Inspiron"]);
  assert.equal(r.products.find((p) => p.name === "Dell Inspiron").inStock, false);
});
test("16GB within 60000: ASUS in stock, Dell listed but out of stock", () => {
  const r = filterProducts({ category: "laptop", maxPrice: 60000, minRamGB: 16 });
  assert.deepEqual(names(r), ["ASUS Vivobook", "Dell Inspiron"]);
  assert.deepEqual(r.products.filter((p) => p.inStock).map((p) => p.name), ["ASUS Vivobook"]);
});
test("unavailable RAM requirement, and accessories without RAM", () => {
  assert.equal(filterProducts({ category: "laptop", minRamGB: 64 }).count, 0);
  assert.equal(filterProducts({ category: "accessories", minRamGB: 8 }).count, 0);
  assert.equal(filterProducts({ category: "accessories", maxPrice: 3500 }).count, 2);
});
test("stock check", () => {
  assert.equal(checkStock("Dell Inspiron").products[0].available, false);
  assert.equal(checkStock("Logitech Mouse").products[0].stock, 20);
});
test("bonus bundle: total, budget, insufficient stock, unknown", () => {
  const r = bundlePrice([{ name: "ASUS Vivobook", quantity: 1 }, { name: "Logitech Mouse", quantity: 2 }], 60000);
  assert.equal(r.total, 58000);
  assert.equal(r.withinBudget, true);
  assert.equal(bundlePrice([{ name: "Dell Inspiron", quantity: 1 }]).ok, false);
  assert.equal(bundlePrice([{ name: "Toaster", quantity: 1 }]).ok, false);
});
test("tool schemas reject invalid arguments", async () => {
  const filter = customTools.find((t) => t.name === "filter_products");
  await assert.rejects(() => filter.invoke({ category: "laptop", maxPrice: -5 }));
  await assert.rejects(() => filter.invoke({ category: "laptop", minRamGB: "lots" }));
  assert.equal(JSON.parse(await filter.invoke({ category: "laptop", maxPrice: 60000 })).count, 3);
});

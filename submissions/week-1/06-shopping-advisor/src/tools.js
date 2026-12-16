import { tool } from "@langchain/core/tools";
import { TavilySearch } from "@langchain/tavily";
import { z } from "zod";
import { searchProduct, filterProducts, checkStock, bundlePrice } from "./catalog.js";

const wrap = (name, fn) => async (input) => (console.log(`[tool] ${name}`, JSON.stringify(input)), JSON.stringify(fn(input)));

export const customTools = [
  tool(wrap("search_product", ({ productName }) => searchProduct(productName)), {
    name: "search_product",
    description: "Look up a product in OUR store catalogue by name; returns price, stock, specs.",
    schema: z.object({ productName: z.string().min(1) }),
  }),
  tool(wrap("filter_products", (i) => filterProducts(i)), {
    name: "filter_products",
    description:
      "List OUR store products in a category, optionally with an inclusive max price (INR) and minimum RAM in GB. Includes stock; out-of-stock items are returned too.",
    schema: z.object({
      category: z.string().min(1).describe("e.g. laptop, accessories"),
      maxPrice: z.number().nonnegative().finite().optional(),
      minRamGB: z.number().positive().finite().optional(),
    }),
  }),
  tool(wrap("check_stock", ({ productName }) => checkStock(productName)), {
    name: "check_stock",
    description: "Check whether a product is currently available in OUR store.",
    schema: z.object({ productName: z.string().min(1) }),
  }),
  tool(wrap("calculate_bundle", ({ items, budget }) => bundlePrice(items, budget)), {
    name: "calculate_bundle",
    description: "Combined store price for several products with quantities, optionally compared to a budget (INR). Use for any total cost.",
    schema: z.object({
      items: z.array(z.object({ name: z.string().min(1), quantity: z.number().int().positive() })).min(1),
      budget: z.number().nonnegative().finite().optional(),
    }),
  }),
];

export function makeTavily() {
  return new TavilySearch({ maxResults: 5, topic: "general", searchDepth: "basic" });
}

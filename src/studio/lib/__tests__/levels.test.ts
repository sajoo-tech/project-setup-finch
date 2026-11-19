import { expect, it } from "vitest";
import { levelImage, randomLevels } from "../levels";
import { initialState, upgradeLevels } from "../productState";

it("body and acidity random levels span 1 through 5", () => {
  expect(randomLevels(() => 0)).toMatchObject({ body: 1, acidity: 1 });
  expect(randomLevels(() => 0.999)).toMatchObject({ body: 5, acidity: 5 });
});
it("roast can only be 3 or 4", () => {
  expect(randomLevels(() => 0).roast).toBe(3);
  expect(randomLevels(() => 0.999).roast).toBe(4);
  for (let n = 0; n < 100; n++) expect([3, 4]).toContain(randomLevels(() => n / 100).roast);
});
it("saved levels survive upgrades and reload merges without changing product text", () => {
  const state = initialState();
  const next = upgradeLevels(state);
  expect(upgradeLevels(next)).toEqual(next);
  for (const [slug, p] of Object.entries(next.products)) expect(p.info).toEqual(state.products[slug]?.info);
});
it("fills the first circles black matching the requested level", () => {
  const product = Object.values(initialState().products)[0];
  if (!product) throw new Error("Missing product");
  product.levels = { body: 2, acidity: 3, roast: 4 };
  for (const [key, count] of [["body", 2], ["acidity", 3], ["roast", 4]] as const) {
    const svg = decodeURIComponent(levelImage(key, product).split(",")[1] ?? "");
    expect(svg.match(/<circle/g)).toHaveLength(count);
    expect(svg.match(/fill="black"/g)).toHaveLength(count);
  }
});
import { describe, expect, it } from "vitest";
import { initialState, builtInTemplates, upgradeSingleFixedTemplate, upgradeProductFrontImages } from "../productState";
import { frontLabelDesign, textLayer, backLabelDesign } from "../design";
import { BACK_TEMPLATE_URL, BASE_PRODUCTS, PRODUCT_BACK_URLS } from "../../data/products";

describe("single fixed back-label template", () => {
  it("keeps only the single uploaded fixed back template and the front template", () => {
    const templates = builtInTemplates();
    expect(templates.map((item) => item.id)).toEqual(["tpl-back", "tpl-front"]);
    const back = templates.find((item) => item.id === "tpl-back");
    const background = back?.design.layers.find((layer) => layer.name === "Arka etiket şablonu");
    expect(background?.type === "image" && background.src).toBe(BACK_TEMPLATE_URL);
  });

  it("uses supplied finished labels and keeps the shared template for the other products", () => {
    const state = initialState();
    expect(BASE_PRODUCTS).toHaveLength(19);
    for (const info of BASE_PRODUCTS) {
      const product = state.products[info.slug];
      if (PRODUCT_BACK_URLS[info.slug]) {
        expect(product?.templateId).toBe("tpl-product-back");
        const background = product?.design.layers.find((layer) => layer.name === "Ürüne özel arka etiket");
        expect(background?.type === "image" && background.src).toBe(PRODUCT_BACK_URLS[info.slug]);
        expect(background?.type === "image" && background.src.startsWith("/__l5e/assets-v1/")).toBe(true);
      } else {
        expect(product?.templateId).toBe("tpl-back");
        const background = product?.design.layers.find((layer) => layer.name === "Arka etiket şablonu");
        expect(background?.type === "image" && background.src).toBe(BACK_TEMPLATE_URL);
      }
    }
  });

  it("upgrades saved back labels and removes old variant templates without changing product data or custom artwork", () => {
    const state = initialState();
    const product = state.products["peru-organic-decaf"];
    if (!product) throw new Error("Missing product");
    const custom = textLayer({ name: "Custom", text: "Keep me", x: 0.1, y: 0.8, w: 0.3, h: 0.02 });
    product.design = backLabelDesign();
    product.lot = "KENYA-LOT";
    product.templateId = "tpl-back-blue";
    product.design.layers = [
      ...product.design.layers.map((layer) => layer.type === "image" && layer.name === "Arka etiket şablonu" ? { ...layer, src: "/old-back.png" } : layer),
      custom,
    ];
    state.templates.push({ id: "tpl-back-blue", name: "Arka Etiket — Mavi", builtIn: true, design: structuredClone(product.design), updatedAt: 0 });
    const template = state.templates[0];
    if (!template) throw new Error("Missing template");
    template.design.layers = template.design.layers.map((layer) =>
      layer.type === "image" && layer.name === "Arka etiket şablonu" ? { ...layer, src: "/old-back.png" } : layer,
    );
    state.target = { kind: "template", id: "tpl-back-blue" };

    const next = upgradeSingleFixedTemplate(state);
    const upgraded = next.products["peru-organic-decaf"];
    const background = upgraded?.design.layers.find((layer) => layer.name === "Arka etiket şablonu");
    expect(upgraded?.lot).toBe("KENYA-LOT");
    expect(upgraded?.templateId).toBe("tpl-back");
    expect(upgraded?.design.layers.find((layer) => layer.id === custom.id)).toEqual(custom);
    expect(background?.type === "image" && background.src).toBe(BACK_TEMPLATE_URL);
    expect(next.templates.map((item) => item.id)).toEqual(["tpl-back", "tpl-front"]);
    const backTemplateBg = next.templates.find((item) => item.id === "tpl-back")?.design.layers.find((layer) => layer.name === "Arka etiket şablonu");
    expect(backTemplateBg?.type === "image" && backTemplateBg.src).toBe(BACK_TEMPLATE_URL);
    expect(next.target).toEqual({ kind: "template", id: "tpl-back" });
    expect(upgradeSingleFixedTemplate(next)).toEqual(next);
  });

  it("does not replace a product's front design during the assignment upgrade", () => {
    const state = initialState();
    const slug = "colombia-supremo";
    const product = state.products[slug];
    if (!product) throw new Error("Missing Colombia");
    product.design = frontLabelDesign();
    product.templateId = "tpl-front";
    const before = structuredClone(product.design);
    const next = upgradeSingleFixedTemplate(state);
    expect(next.products[slug]?.design).toEqual(before);
    expect(next.products[slug]?.templateId).toBe("tpl-front");
  });

  it("updates saved product front image URLs without overwriting user overrides or designs", () => {
    const state = initialState();
    const uploadedSlugs = [
      "colombia-supremo", "guatemala-antigua", "jamaica-blue-mountain", "kenya-aa",
      "moka-pot-blend", "nicaragua-gold", "special-espresso-blend", "special-filter-blend",
      "sumatra-blue-batak", "espresso-african-gold",
    ];
    for (const slug of uploadedSlugs) {
      expect(state.products[slug]?.info.front).toMatch(/^\/__l5e\/assets-v1\/.+\.webp$/);
    }
    const kenya = state.products["kenya-aa"];
    if (!kenya) throw new Error("Missing Kenya");
    kenya.info.front = "/old-broken.png";
    kenya.frontOverride = "media:custom";
    const next = upgradeProductFrontImages(state);
    expect(next.products["kenya-aa"]?.info.front).toBe(BASE_PRODUCTS.find((p) => p.slug === "kenya-aa")?.front);
    expect(next.products["kenya-aa"]?.frontOverride).toBe("media:custom");
  });
});

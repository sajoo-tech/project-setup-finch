import { describe, expect, it } from "vitest";
import sheet from "../../data/productSheet.json";
import { initialState, upgradeProductSheet, upgradeLabelInformation, upgradeMissingInformation, applyProductPatch, mergeSaved } from "../productState";
import { resolveText, tokenData } from "../tokens";

describe("uploaded product sheet", () => {
  it.each(Object.entries(sheet))("imports every characteristic and tracking code for %s", (slug, row) => {
    const p = initialState().products[slug];
    expect(p).toBeDefined();
    if (!p) throw new Error(slug);
    const { lot, cert, levels, ...info } = row;
    expect(p.info).toMatchObject(info);
    expect(p.levels).toEqual(levels);
    expect([p.lot, p.cert]).toEqual([lot, cert]);
    expect(resolveText("{body}|{aroma}|{altitude}|{lot}|{cert}", tokenData(p))).toBe(`${row.body}|${row.aroma}|${row.altitude}|${lot}|${cert}`);
  });
  it("keeps all 18 source dates and grind selections blank", () => {
    const state = initialState();
    const products = Object.keys(sheet).filter((slug) => slug !== "espresso-african-gold").map((slug) => {
      const product = state.products[slug];
      if (!product) throw new Error(slug);
      return product;
    });
    expect(products).toHaveLength(18);
    for (const p of products) expect([p.roast, p.tett, p.grinds]).toEqual(["", "", []]);
  });
  it("imports updated origins and keeps unspecified values explicit", () => {
    const s = initialState();
    expect(s.products["colombia-supremo"]?.info.altitude).toBe("1.400–1.900 m");
    expect(s.products["sumatra-blue-batak"]?.info.process).toBe("Wet-hulled (Giling Basah)");
    expect(s.products["special-filter-blend"]?.info.altitude).toBe("Bileşenlere göre değişir");
    expect(s.products["colombia-supremo"]?.lot).toBe("FC-LT-K7Q4M9");
    expect(s.products["colombia-supremo"]?.cert).toBe("FC-CR-8M2QX7");
  });
  it("updates existing records without losing artwork, subtitle or production dates", () => {
    const s = initialState();
    const p = s.products["kenya-aa"];
    if (!p) throw new Error("Missing Kenya");
    s.products["kenya-aa"] = applyProductPatch(p, { info: { aroma: "Old", subtitle: "My subtitle" }, roast: "2026-11-01", grinds: ["moka"] });
    const updated = upgradeProductSheet(s).products["kenya-aa"];
    expect(updated?.info.aroma).toBe("Siyah frenk üzümü\nKırmızı meyve");
    expect(updated?.info.subtitle).toBe("My subtitle");
    expect(updated?.roast).toBe("2026-11-01");
    expect(updated?.grinds).toEqual(["moka"]);
    expect(updated?.design).toEqual(p.design);
  });
  it("retains subsequent user changes when saved state is reopened", () => {
    const s = upgradeProductSheet(initialState());
    const p = s.products["colombia-supremo"];
    if (!p) throw new Error("Missing Colombia");
    s.products["colombia-supremo"] = applyProductPatch(p, { info: { aroma: "My tasting" }, lot: "REAL-LOT" });
    const restored = mergeSaved(JSON.parse(JSON.stringify(s)));
    expect(restored.products["colombia-supremo"]?.info.aroma).toBe("My tasting");
    expect(restored.products["colombia-supremo"]?.lot).toBe("REAL-LOT");
  });
  it("updates saved labels without resetting designs, tracking data or print order", () => {
    const s = initialState();
    const p = s.products["moka-pot-blend"];
    if (!p) throw new Error("Missing Moka");
    p.lot = "MY-LOT";
    p.cert = "MY-CERT";
    p.roast = "2026-11-17";
    p.frontOverride = "media:custom";
    p.levels = { body: 1, acidity: 5, roast: 3 };
    s.print.batch = ["moka-pot-blend", "honduras"];
    const next = upgradeLabelInformation(s);
    expect(next.products["moka-pot-blend"]?.levels).toEqual({ body: 4, acidity: 2, roast: 4 });
    expect(next.products["moka-pot-blend"]?.design).toBe(p.design);
    expect(next.products["moka-pot-blend"]).toMatchObject({ lot: "MY-LOT", cert: "MY-CERT", roast: "2026-11-17", frontOverride: "media:custom" });
    expect(next.print).toBe(s.print);
    expect(next.products["honduras"]?.info.region).toBe("Marcala (La Paz)");
    expect(next.products["kolombiya-huila"]?.info.variety).toBe("Caturra, Castillo");
  });
  it("completes only legacy unspecified blend fields and never invents tracking codes", () => {
    const s = initialState();
    const filter = s.products["special-filter-blend"];
    if (!filter) throw new Error("Missing filter");
    filter.info = { ...filter.info, name: "Özel Filtrem", origin: "Belirtilmemiş (harman)", region: "Belirtilmemiş", altitude: "Belirtilmemiş", process: "Belirtilmemiş" };
    const decaf = s.products["decaf-kafeinsiz-turk-kahvesi"];
    if (!decaf) throw new Error("Missing decaf");
    decaf.info = { ...decaf.info, origin: "Belirtilmemiş", region: "Belirtilmemiş", altitude: "Belirtilmemiş" };
    const colombia = s.products["colombia-supremo"];
    if (!colombia) throw new Error("Missing Colombia");
    colombia.info.origin = "Benim menşeim";
    const next = upgradeMissingInformation(s);
    expect(next.products["special-filter-blend"]?.info).toMatchObject({ name: "Özel Filtrem", origin: "Çoklu menşe (harman)", region: "Farklı üretim bölgeleri", altitude: "Bileşenlere göre değişir", process: "Bileşenlere göre değişir" });
    expect(next.products["decaf-kafeinsiz-turk-kahvesi"]?.info).toMatchObject({ origin: "Çoklu menşe", region: "Farklı üretim bölgeleri", altitude: "Bileşenlere göre değişir" });
    expect(next.products["colombia-supremo"]?.info.origin).toBe("Benim menşeim");
    expect(next.products["special-filter-blend"]?.design).toBe(filter.design);
    expect([next.products["honduras"]?.lot, next.products["honduras"]?.cert, next.products["kolombiya-huila"]?.lot, next.products["kolombiya-huila"]?.cert]).toEqual(["", "", "", ""]);
    for (const p of Object.values(initialState().products)) expect(Object.values(p.info).some((v) => v.startsWith("Belirtilmemiş"))).toBe(false);
  });
});
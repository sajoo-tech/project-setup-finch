import { describe, expect, it } from "vitest";
import { initialState, upgradeProductBackLabels } from "../productState";
import { PRODUCT_BACK_URLS } from "../../data/products";
import productSheet from "../../data/productSheet.json";
describe("product-specific back labels", () => {
 it("covers all products in the sheet", () => { expect(Object.keys(PRODUCT_BACK_URLS).sort()).toEqual(Object.keys(productSheet).sort()); expect(Object.keys(PRODUCT_BACK_URLS)).toHaveLength(19); });
 it("leaves only roast date and best before editable", () => { const s=upgradeProductBackLabels(initialState()); for(const slug of Object.keys(PRODUCT_BACK_URLS)){ expect(s.products[slug]?.templateId).toBe("tpl-product-back"); expect(s.products[slug]?.design.layers.filter(l=>!l.locked).map(l=>l.role)).toEqual(["roast","tett"]); } });
 it("preserves saved dates and grind choices", () => { const b=initialState(),p=b.products["kenya-aa"]!,s=upgradeProductBackLabels({...b,products:{...b.products,"kenya-aa":{...p,roast:"2026-12-01",tett:"2027-12-01",grinds:["espresso"]}}}); expect(s.products["kenya-aa"]?.roast).toBe("2026-12-01"); expect(s.products["kenya-aa"]?.grinds).toEqual(["espresso"]); });
});

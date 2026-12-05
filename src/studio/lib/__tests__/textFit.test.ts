import { describe, expect, it } from "vitest";
import { fitText } from "../textFit";

describe("bounded label text", () => {
  const measure = (text: string, size: number) => text.length * size * 0.5;
  it("keeps complete long origin values inside their available width and height", () => {
    const text = "Kenya AA / Ethiopia Sidamo / Tanzania Peaberry";
    const result = fitText(text, 370, 43, 35, 1.03, measure);
    expect(result.lines.join(" ")).toBe(text);
    expect(result.lines.length * result.size * 1.03).toBeLessThanOrEqual(43);
    for (const line of result.lines) expect(measure(line, result.size)).toBeLessThanOrEqual(370);
    const larger = result.size + 0.001;
    expect(result.lines.length * larger * 1.03 > 43 || result.lines.some((line) => measure(line, larger) > 370)).toBe(true);
  });
  it("fits an unbroken word without truncating or overflowing", () => {
    const text = "A".repeat(100);
    const result = fitText(text, 100, 20, 35, 1, measure);
    expect(result.lines).toEqual([text]);
    expect(measure(text, result.size)).toBeLessThanOrEqual(100);
  });
  it("retains user-entered explicit lines", () => {
    expect(fitText("Karamel\nSütlü", 100, 40, 20, 1, measure).lines).toEqual(["Karamel", "Sütlü"]);
  });
});
export type Parts = 4 | 8;
export interface OrderFields {
  orderNumber: string;
  recipient: string;
  address: string;
  city: string;
  products: string;
  carrier: string;
}
export interface BarcodeCheck {
  decoded: string;
  printed: string;
  manual: boolean;
}
export function barcodeMatches(check: BarcodeCheck) {
  return Boolean(check.decoded && check.printed && check.decoded === check.printed);
}
export function a4Cells(parts: Parts) {
  const rows = parts / 2;
  return Array.from({ length: parts }, (_, i) => ({ x: (i % 2) * 105, y: Math.floor(i / 2) * (297 / rows), w: 105, h: 297 / rows }));
}
export function paginate<T>(items: T[], parts: Parts): T[][] {
  return Array.from({ length: Math.ceil(items.length / parts) }, (_, i) => items.slice(i * parts, (i + 1) * parts));
}
export function exportIssues(orders: { id: string; fields: OrderFields; barcode: BarcodeCheck }[]) {
  const numbers = orders.map(o => o.fields.orderNumber.trim());
  return orders.flatMap((order, i) => {
    const issues: string[] = [];
    if (!numbers[i]) issues.push("Sipariş numarası eksik");
    if (numbers[i] && numbers.filter(n => n === numbers[i]).length > 1) issues.push("Tekrarlanan sipariş numarası");
    if (!barcodeMatches(order.barcode)) issues.push("Barkod ile kaynak numarası doğrulanmadı");
    return issues.map(message => ({ id: order.id, message }));
  });
}
/** Only explicit source headings are interpreted; absent values remain empty. */
export function extractFields(lines: string[]): OrderFields {
  const pick = (pattern: RegExp) => {
    const index = lines.findIndex(line => pattern.test(line));
    if (index < 0) return "";
    return lines[index]?.replace(pattern, "").replace(/^\s*[:#-]\s*/, "").trim() || lines[index + 1]?.trim() || "";
  };
  const carrier = lines.join(" ").match(/Aras\s*Kargo|Trendyol\s*Express|Yurtiçi\s*Kargo|MNG\s*Kargo|Sürat\s*Kargo|PTT\s*Kargo|Hepsijet/i)?.[0] || "";
  return {
    orderNumber: pick(/^(?:sipariş\s*(?:numarası|no(?:su)?|n[o0])|order\s*(?:number|no))\s*/i),
    recipient: pick(/^(?:alıcı(?:\s*adı(?:\s*soyadı)?)?|teslim\s*alan|recipient)\s*/i),
    address: pick(/^(?:teslimat\s*adresi|teslimat\s*adres|adres|delivery\s*address)\s*/i),
    city: pick(/^(?:il\s*\/\s*ilçe|ilçe\s*\/\s*il|şehir|city)\s*/i),
    products: lines.filter(line => /ürün|adet|gram|öğüt|çekirdek|varyasyon|\b\d+\s*(?:g|kg)\b/i.test(line)).join("\n"),
    carrier,
  };
}
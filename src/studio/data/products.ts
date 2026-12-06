import type { ProductInfo } from "../types";
import colombia from "@/assets/labels/colombiasupremo.webp.asset.json";
import ethiopia from "@/assets/labels/ethiopiansidamo.png.asset.json";
import guatemala from "@/assets/labels/guatemalaantigua.webp.asset.json";
import jamaica from "@/assets/labels/jamaicabluemountainn.webp.asset.json";
import kenya from "@/assets/labels/kenya.webp.asset.json";
import nicaragua from "@/assets/labels/nicaragua.webp.asset.json";
import peruPapagayo from "@/assets/labels/perupapagoya.png.asset.json";
import sumatra from "@/assets/labels/sumatrabluebatak.webp.asset.json";
import uganda from "@/assets/labels/ugandabigusi.png.asset.json";
import moka from "@/assets/labels/mokapotblend.webp.asset.json";
import espresso from "@/assets/labels/specialespresso.webp.asset.json";
import espressoAfricanGold from "@/assets/labels/espressoafricangold.webp.asset.json";
import filter from "@/assets/labels/specialfilterblend.webp.asset.json";
import turkDecaf from "@/assets/labels/turkdecaf.png.asset.json";
import peruDecaf from "@/assets/labels/perudecaf.png.asset.json";
import backTemplate from "@/assets/labels/back-label-balanced.webp.asset.json";
import productSheet from "./productSheet.json";

export const BACK_TEMPLATE_URL = backTemplate.url;

/** Finished per-product back labels, keyed by product slug (file name = slug). */
export const PRODUCT_BACK_URLS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<{ url: string }>("@/assets/labels/back/*.webp.asset.json", { eager: true, import: "default" }))
    .map(([path, a]) => [path.split("/").pop()!.replace(".webp.asset.json", ""), a.url]),
);

type Seed = Omit<ProductInfo, "weight" | "subtitle"> & { weight?: string; subtitle?: string };

/** subtitle "" = automatic ("Kategori · Menşei"). */
const P = (s: Seed): ProductInfo => {
  const row = productSheet[s.slug as keyof typeof productSheet];
  if (!row) return { weight: "250 g", subtitle: "", ...s };
  const { lot: _lot, cert: _cert, levels: _levels, ...info } = row;
  return { weight: "250 g", subtitle: "", ...s, ...info };
};

// Product list from the For Coffee product sheet (Excel "Ürün Listesi") + the original config.
export const BASE_PRODUCTS: ProductInfo[] = [
  P({ slug: "colombia-supremo", name: "Colombia Supremo", code: "FC-SO01", category: "Single Origin", origin: "Kolombiya", region: "Huila", altitude: "1200–2000 m", variety: "Arabica", process: "Yıkanmış", roastLevel: "Orta", body: "Orta", acidity: "Orta", aroma: "Karamel, sütlü çikolata", balance: "Dengeli", finish: "Fındık dokunuşu", notes: "Karamel, sütlü çikolata", flag: "colombia", front: colombia.url }),
  P({ slug: "costa-rica-tarrazu", name: "Costa Rica Tarrazú", code: "", category: "Single Origin", origin: "Kosta Rika", region: "Tarrazú", altitude: "", variety: "Arabica", process: "", roastLevel: "Orta", body: "", acidity: "", aroma: "", balance: "", finish: "", notes: "", flag: "costa-rica", front: "" }),
  P({ slug: "decaf-kafeinsiz-turk-kahvesi", name: "Decaf Kafeinsiz Türk Kahvesi", code: "FC-KS13", category: "Kafeinsiz", origin: "—", region: "", altitude: "", variety: "", process: "Swiss Water Process", roastLevel: "", body: "", acidity: "", aroma: "Yoğun aroma", balance: "", finish: "", notes: "Yoğun aroma, köpüklü içim", flag: "turkey", front: turkDecaf.url }),
  P({ slug: "ethiopian-sidamo", name: "Ethiopian Sidamo", code: "FC-SO02", category: "Single Origin", origin: "Etiyopya", region: "Sidamo", altitude: "1800–2200 m", variety: "Arabica", process: "Yıkanmış", roastLevel: "Orta", body: "Hafif–orta", acidity: "Yüksek", aroma: "Çiçeksi, narenciye", balance: "Zarif", finish: "Meyvemsi", notes: "Çiçeksi, narenciye, meyvemsi", flag: "ethiopia", front: ethiopia.url }),
  P({ slug: "guatemala-antigua", name: "Guatemala Antigua", code: "FC-SO03", category: "Single Origin", origin: "Guatemala", region: "Antigua", altitude: "1500–2000 m", variety: "Arabica", process: "Yıkanmış", roastLevel: "Orta", body: "Dengeli", acidity: "Hafif", aroma: "Kakao, hafif baharat", balance: "Temiz", finish: "Hafif narenciye", notes: "Kakao, hafif baharat, hafif narenciye", flag: "guatemala", front: guatemala.url }),
  P({ slug: "jamaica-blue-mountain", name: "Jamaica Blue Mountain – %100 Arabica", code: "FC-SO04", category: "Single Origin", origin: "Jamaika", region: "Blue Mountain", altitude: "", variety: "%100 Arabica", process: "Yıkanmış", roastLevel: "Orta", body: "Düşük", acidity: "Orta", aroma: "Çiçeksi, narenciye", balance: "Rafine, yumuşak", finish: "Tatlı çikolata", notes: "Çiçeksi, narenciye, tatlı çikolata", flag: "jamaica", front: jamaica.url }),
  P({ slug: "kenya-aa", name: "Kenya AA", code: "FC-SO05", category: "Single Origin", origin: "Kenya", region: "Kirinyaga, Nyeri", altitude: "1600–2200 m", variety: "Arabica", process: "Yıkanmış", roastLevel: "Orta", body: "Orta", acidity: "Yüksek", aroma: "Kırmızı meyve", balance: "Canlı", finish: "Şekerli tatlılık", notes: "Kırmızı meyve, şekerli tatlılık", flag: "kenya", front: kenya.url }),
  P({ slug: "moka-pot-blend", name: "Moka Pot Blend – Italian Style Espresso Harmanı", code: "FC-HR10", category: "Harman", origin: "Kolombiya, Guatemala, Kenya", region: "", altitude: "", variety: "Arabica", process: "", roastLevel: "Orta–Koyu", body: "Yüksek", acidity: "Düşük–orta", aroma: "Bitter kakao, karamel", balance: "Kadifemsi", finish: "Kavrulmuş fındık", notes: "Bitter kakao, karamel, kavrulmuş fındık", flag: "italy", front: moka.url }),
  P({ slug: "nicaragua-gold", name: "Nicaragua Gold", code: "FC-SO06", category: "Single Origin", origin: "Nikaragua", region: "", altitude: "", variety: "Arabica", process: "", roastLevel: "", body: "", acidity: "", aroma: "Yasemin, narenciye", balance: "Aromatik, dengeli", finish: "Karamel, fındık", notes: "Yasemin, narenciye, karamel, fındık", flag: "nicaragua", front: nicaragua.url }),
  P({ slug: "peru-ecoforest", name: "Peru Ecoforest", code: "", category: "Single Origin", origin: "Peru", region: "", altitude: "", variety: "Arabica", process: "", roastLevel: "", body: "", acidity: "", aroma: "", balance: "", finish: "", notes: "", flag: "peru", front: "" }),
  P({ slug: "peru-organic-decaf", name: "Peru Organic Decaf", code: "FC-KS14", category: "Kafeinsiz", origin: "Peru", region: "", altitude: "", variety: "Arabica", process: "Swiss Water Process", roastLevel: "", body: "", acidity: "Düşük", aroma: "Kakao, hafif karamel", balance: "", finish: "Temiz", notes: "Kakao, hafif karamel, kuruyemiş", flag: "peru", front: peruDecaf.url }),
  P({ slug: "peru-papagayo-grade-1", name: "Peru Papagayo Grade 1", code: "FC-SO07", category: "Single Origin", origin: "Peru", region: "Cajamarca", altitude: "1600–1900 m", variety: "Arabica", process: "Yıkanmış", roastLevel: "Orta", body: "Orta", acidity: "Orta", aroma: "Fındık, vanilya", balance: "Dengeli", finish: "Meyvemsi", notes: "Tatlılık, meyvemsi notalar, fındık, vanilya", flag: "peru", front: peruPapagayo.url }),
  P({ slug: "special-espresso-blend", name: "Special Espresso Blend", code: "FC-HR11", category: "Harman", origin: "Guatemala, Kolombiya, Kosta Rika", region: "", altitude: "", variety: "Arabica", process: "", roastLevel: "", body: "Dengeli", acidity: "", aroma: "Çikolata, karamel", balance: "Pürüzsüz", finish: "Hafif fındık", notes: "Çikolata, karamel, hafif fındık", flag: "", front: espresso.url }),
  P({ slug: "special-filter-blend", name: "Special Filter Blend", code: "FC-HR12", category: "Harman", origin: "—", region: "", altitude: "", variety: "Arabica", process: "", roastLevel: "Orta", body: "Orta", acidity: "Dengeli", aroma: "Kırmızı meyve, çikolata", balance: "Yumuşak", finish: "Karamel", notes: "Kırmızı meyve, çikolata, karamel", flag: "", front: filter.url }),
  P({ slug: "sumatra-blue-batak", name: "Sumatra Blue Batak", code: "FC-SO08", category: "Single Origin", origin: "Endonezya", region: "Sumatra", altitude: "", variety: "Arabica", process: "", roastLevel: "Orta", body: "Yoğun", acidity: "Belirgin", aroma: "Çikolata, toprak", balance: "", finish: "", notes: "Çikolata, toprak", flag: "indonesia", front: sumatra.url }),
  P({ slug: "uganda-bigusi", name: "Uganda Bigusi", code: "FC-SO09", category: "Single Origin", origin: "Uganda", region: "Bigusi", altitude: "1400–1900 m", variety: "%100 Arabica", process: "Yıkanmış", roastLevel: "Orta", body: "Dengeli", acidity: "Orta, canlı", aroma: "Kakao, bitter çikolata", balance: "Dengeli", finish: "Temiz ve kalıcı", notes: "Kakao, bitter çikolata, hafif narenciye", flag: "uganda", front: uganda.url }),
  P({ slug: "honduras", name: "Honduras", code: "", category: "Single Origin", origin: "Honduras", region: "", altitude: "", variety: "", process: "", roastLevel: "", body: "", acidity: "", aroma: "", balance: "", finish: "", notes: "", flag: "", front: "" }),
  P({ slug: "kolombiya-huila", name: "Kolombiya Huila", code: "", category: "Single Origin", origin: "Kolombiya", region: "", altitude: "", variety: "", process: "", roastLevel: "", body: "", acidity: "", aroma: "", balance: "", finish: "", notes: "", flag: "colombia", front: "" }),
  P({ slug: "espresso-african-gold", name: "Espresso African Gold", code: "", category: "Harman", origin: "Kenya", region: "", altitude: "", variety: "Arabica", process: "", roastLevel: "Orta", body: "Dengeli", acidity: "Canlı, parlak", aroma: "Meyvemsi, çiçeksi", balance: "Canlı", finish: "Parlak", notes: "Meyvemsi, çiçeksi, canlı asidite", flag: "kenya", front: espressoAfricanGold.url }),
];

export const GRINDS = [
  { key: "cekirdek", label: "Çekirdek" },
  { key: "espresso", label: "Espresso" },
  { key: "moka", label: "Moka Pot" },
  { key: "filtre", label: "Filtre Kahve" },
  { key: "french", label: "French Press" },
  { key: "cold", label: "Cold Brew" },
] as const;

export const CATEGORIES = ["Single Origin", "Harman", "Kafeinsiz"];

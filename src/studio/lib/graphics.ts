// Built-in vector graphics (flags + icons) as SVG strings, rendered onto canvas as images.

const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

const hStripes = (colors: string[], weights?: number[]) => {
  const ws = weights ?? colors.map(() => 1);
  const total = ws.reduce((a, b) => a + b, 0);
  let y = 0;
  return colors
    .map((c, i) => {
      const h = ((ws[i] ?? 1) / total) * 200;
      const r = `<rect x="0" y="${y}" width="300" height="${h + 0.5}" fill="${c}"/>`;
      y += h;
      return r;
    })
    .join("");
};
const vStripes = (colors: string[]) =>
  colors.map((c, i) => `<rect x="${(i * 300) / colors.length}" y="0" width="${300 / colors.length + 0.5}" height="200" fill="${c}"/>`).join("");

export const FLAGS: Record<string, { label: string; svg: string }> = {
  colombia: { label: "Kolombiya", svg: svg(300, 200, hStripes(["#FCD116", "#003893", "#CE1126"], [2, 1, 1])) },
  "costa-rica": { label: "Kosta Rika", svg: svg(300, 200, hStripes(["#002B7F", "#fff", "#CE1126", "#fff", "#002B7F"], [1, 1, 2, 1, 1])) },
  ethiopia: { label: "Etiyopya", svg: svg(300, 200, hStripes(["#078930", "#FCDD09", "#DA121A"]) + `<circle cx="150" cy="100" r="44" fill="#0F47AF"/><polygon points="150,64 159,91 188,91 165,108 173,135 150,119 127,135 135,108 112,91 141,91" fill="none" stroke="#FCDD09" stroke-width="4"/>`) },
  guatemala: { label: "Guatemala", svg: svg(300, 200, vStripes(["#4997D0", "#fff", "#4997D0"]) + `<circle cx="150" cy="100" r="22" fill="none" stroke="#6ab04c" stroke-width="6"/>`) },
  jamaica: { label: "Jamaika", svg: svg(300, 200, `<rect width="300" height="200" fill="#009B3A"/><polygon points="0,0 150,100 0,200" fill="#000"/><polygon points="300,0 150,100 300,200" fill="#000"/><path d="M0,0 L300,200 M300,0 L0,200" stroke="#FED100" stroke-width="30"/>`) },
  kenya: { label: "Kenya", svg: svg(300, 200, hStripes(["#000", "#fff", "#BB0000", "#fff", "#006600"], [6, 1, 6, 1, 6]) + `<ellipse cx="150" cy="100" rx="26" ry="60" fill="#BB0000" stroke="#000" stroke-width="6"/>`) },
  nicaragua: { label: "Nikaragua", svg: svg(300, 200, hStripes(["#0067C6", "#fff", "#0067C6"]) + `<polygon points="150,82 168,115 132,115" fill="none" stroke="#c8a02a" stroke-width="4"/>`) },
  peru: { label: "Peru", svg: svg(300, 200, vStripes(["#D91023", "#fff", "#D91023"])) },
  indonesia: { label: "Endonezya", svg: svg(300, 200, hStripes(["#CE1126", "#fff"])) },
  uganda: { label: "Uganda", svg: svg(300, 200, hStripes(["#000", "#FCDC04", "#D90000", "#000", "#FCDC04", "#D90000"]) + `<circle cx="150" cy="100" r="34" fill="#fff"/><circle cx="150" cy="100" r="16" fill="#9CA69C"/>`) },
  turkey: { label: "Türkiye", svg: svg(300, 200, `<rect width="300" height="200" fill="#E30A17"/><circle cx="115" cy="100" r="50" fill="#fff"/><circle cx="127.5" cy="100" r="40" fill="#E30A17"/><polygon points="170,100 197,91 180,114 180,86 197,109" fill="#fff"/>`) },
  italy: { label: "İtalya", svg: svg(300, 200, vStripes(["#009246", "#fff", "#CE2B37"])) },
  brazil: { label: "Brezilya", svg: svg(300, 200, `<rect width="300" height="200" fill="#009C3B"/><polygon points="150,20 280,100 150,180 20,100" fill="#FFDF00"/><circle cx="150" cy="100" r="44" fill="#002776"/>`) },
};

const stroke = (paths: string, color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

export const ICONS: Record<string, { label: string; paths: string }> = {
  bean: { label: "Kahve çekirdeği", paths: `<ellipse cx="12" cy="12" rx="6.5" ry="9" transform="rotate(35 12 12)"/><path d="M8.5 18.5c1.5-3 1.5-6 3.5-9s3.5-4 3.5-4"/>` },
  cup: { label: "Fincan", paths: `<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><path d="M6 2v2M10 2v2M14 2v2"/>` },
  leaf: { label: "Yaprak", paths: `<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>` },
  flame: { label: "Alev / kavurma", paths: `<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>` },
  mountain: { label: "Dağ / rakım", paths: `<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>` },
  star: { label: "Yıldız", paths: `<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>` },
  award: { label: "Sertifika / ödül", paths: `<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>` },
  check: { label: "Onay", paths: `<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>` },
  pin: { label: "Konum", paths: `<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>` },
  calendar: { label: "Takvim", paths: `<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>` },
  drop: { label: "Damla", paths: `<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>` },
  globe: { label: "Dünya", paths: `<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>` },
};

const toDataUrl = (s: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;

export const flagUrl = (key: string) => {
  const f = FLAGS[key];
  return f ? toDataUrl(f.svg) : "";
};
export const iconUrl = (key: string, color: string) => {
  const i = ICONS[key];
  return i ? toDataUrl(stroke(i.paths, color)) : "";
};

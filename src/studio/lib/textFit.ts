/** Largest bounded font size, preserving all characters and explicit line breaks. */
export function fitText(text: string, width: number, height: number, maximum: number, lineHeight: number, measure: (text: string, size: number) => number) {
  const wrap = (size: number) => text.split("\n").flatMap((paragraph) => {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && measure(next, size) > width) { lines.push(line); line = word; }
      else line = next;
    }
    lines.push(line);
    return lines;
  });
  const fits = (lines: string[], size: number) => lines.length * size * lineHeight <= height && lines.every((line) => measure(line, size) <= width);
  let low = 0, high = maximum;
  const full = wrap(maximum);
  if (fits(full, maximum)) return { size: maximum, lines: full };
  for (let i = 0; i < 32; i++) {
    const middle = (low + high) / 2;
    if (fits(wrap(middle), middle)) low = middle;
    else high = middle;
  }
  return { size: low, lines: wrap(low) };
}
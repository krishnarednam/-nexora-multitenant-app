// Small colour utilities used to derive a full palette from a company's two brand colours.

function toRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: number[]) {
  return `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
}

/** Mix `a` toward `b` by `t` (0 → a, 1 → b). */
export function mix(a: string, b: string, t: number) {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

export const lighten = (c: string, t: number) => mix(c, '#FFFFFF', t);
export const darken = (c: string, t: number) => mix(c, '#000000', t);

export function alpha(hex: string, a: number) {
  const [r, g, b] = toRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function luminance(hex: string) {
  const [r, g, b] = toRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Text colour that reads best on `bg`. */
export const onColor = (bg: string) => (contrast(bg, '#FFFFFF') >= contrast(bg, '#14161C') ? '#FFFFFF' : '#14161C');

/**
 * Brand colours can be any hue; when used as text/icons on light surfaces
 * they must stay readable, so we darken until WCAG AA (4.5:1) is met.
 */
export function readableOn(color: string, bg: string) {
  let c = color;
  for (let i = 0; i < 12 && contrast(c, bg) < 4.5; i++) c = darken(c, 0.12);
  return c;
}

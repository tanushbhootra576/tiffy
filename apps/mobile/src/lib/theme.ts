/** Tiffy design tokens — mirrors the web design system. */
export const colors = {
  paper: '#F7F7F7',
  surface: '#FFFFFF',
  surface2: '#F0F0F0',
  ink: '#202020',
  inkSoft: '#5C5C5C',
  inkFaint: '#6B6B6B',
  line: '#E4E4E4',
  lineStrong: '#BDBDBD',
  accent: '#FC8019',
  accentInk: '#B34700',
  accentWash: '#FFF1E6',
  ok: '#16A34A',
  okWash: '#ECFDF3',
  risk: '#9F1239',
  riskWash: '#FFF1F2',
  rail: '#1F1F1F',
  railInk: '#F5F5F5',
  railSoft: '#A8A8A8',
} as const;

export const radius = { sm: 8, md: 14, lg: 20, pill: 999 } as const;

export function inr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

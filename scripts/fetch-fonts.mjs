import { writeFile } from 'node:fs/promises';

const cssUrl = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,200..800&family=Archivo:ital,wght@0,400..700;1,400..600&display=swap';
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

const css = await fetch(cssUrl, { headers: { 'User-Agent': ua } }).then((r) => r.text());

const blocks = css.split('@font-face').slice(1);
const wanted = [];
for (const block of blocks) {
  const family = /font-family: '([^']+)'/.exec(block)?.[1];
  const style = /font-style: ([a-z]+)/.exec(block)?.[1];
  const weight = /font-weight: ([^;]+)/.exec(block)?.[1];
  const range = /unicode-range: ([^;]+)/.exec(block)?.[1] ?? '';
  const url = /src: url\(([^)]+)\)/.exec(block)?.[1];
  const isLatin = range.includes('U+0000-00FF') && !range.includes('U+0100');
  if (!url || !isLatin) continue;
  wanted.push({ family, style, weight, url });
}

const out = [];
for (const f of wanted) {
  const res = await fetch(f.url);
  const buf = Buffer.from(await res.arrayBuffer());
  const b64 = buf.toString('base64');
  const name = `${f.family.replace(/\s+/g, '-').toLowerCase()}-${f.style}`;
  await writeFile(new URL(`../assets/fonts/${name}.woff2`, import.meta.url), buf);
  out.push({ ...f, b64, bytes: buf.length });
  console.log(name, f.weight, `${(buf.length / 1024).toFixed(1)} KB`);
}

let cssOut = '';
for (const f of out) {
  cssOut += `@font-face{font-family:'${f.family}';font-style:${f.style};font-weight:${f.weight};font-stretch:100%;font-display:swap;src:url(data:font/woff2;base64,${f.b64}) format('woff2');}\n`;
}
await writeFile(new URL('../assets/fonts/embedded.css', import.meta.url), cssOut);
console.log('embedded.css', `${(cssOut.length / 1024).toFixed(1)} KB`);

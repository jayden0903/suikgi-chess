// SVG 원본으로 PWA/iOS 아이콘 PNG를 생성합니다.
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public/icons');
mkdirSync(out, { recursive: true });

const knight = readFileSync(join(root, 'public/pieces/bN.svg'), 'utf8')
  .replace(/^<svg[^>]*>/, '')
  .replace(/<\/svg>$/, '');

// pad: 마스커블 아이콘은 안전 영역(80%) 안에 그림이 들어가야 함
function iconSvg({ rounded, pad }) {
  const r = rounded ? 112 : 0;
  const s = 512 - pad * 2;
  const k = (s * 0.62) / 45;
  const kx = 256 - (45 * k) / 2;
  const ky = 256 - (45 * k) / 2 + s * 0.01;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6a4429"/><stop offset="1" stop-color="#3a2619"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fbf4e8"/><stop offset="1" stop-color="#e6d3b5"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="${r}" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="${s * 0.43}" fill="url(#gold)"/>
  <circle cx="256" cy="256" r="${s * 0.43}" fill="none" stroke="#c8702a" stroke-width="${s * 0.025}"/>
  <g transform="translate(${kx} ${ky}) scale(${k})">${knight}</g>
</svg>`;
}

const plain = iconSvg({ rounded: false, pad: 24 });
const maskable = iconSvg({ rounded: false, pad: 70 });
writeFileSync(join(out, 'favicon.svg'), iconSvg({ rounded: true, pad: 24 }));

const jobs = [
  ['icon-192.png', plain, 192],
  ['icon-512.png', plain, 512],
  ['icon-maskable-512.png', maskable, 512],
  ['apple-touch-icon.png', plain, 180],
];
for (const [name, svg, size] of jobs) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(join(out, name));
}
console.log('icons generated:', jobs.map((j) => j[0]).join(', '));

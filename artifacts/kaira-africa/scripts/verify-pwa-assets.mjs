import { readFile } from 'node:fs/promises';

const publicFile = (name) => new URL(`../public/${name}`, import.meta.url);

function assert(condition, message) {
  if (!condition) throw new Error(`PWA asset verification failed: ${message}`);
}

function readPngDimensions(buffer, label) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert(buffer.length >= 24 && buffer.subarray(0, 8).equals(signature), `${label} is not a valid PNG file`);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const manifest = JSON.parse(await readFile(publicFile('manifest.webmanifest'), 'utf8'));
const icons = Array.isArray(manifest.icons) ? manifest.icons : [];

for (const expected of [
  { src: '/kaira-icon-192.png', sizes: '192x192', width: 192, height: 192 },
  { src: '/kaira-icon-512.png', sizes: '512x512', width: 512, height: 512 },
]) {
  const entry = icons.find((icon) => icon.src === expected.src);
  assert(entry, `manifest is missing ${expected.src}`);
  assert(entry.sizes === expected.sizes, `${expected.src} must declare ${expected.sizes}`);
  assert(entry.type === 'image/png', `${expected.src} must declare image/png`);
  assert(String(entry.purpose ?? 'any').split(/\s+/).includes('any'), `${expected.src} must support the any purpose`);
  const image = await readFile(publicFile(expected.src.slice(1)));
  const dimensions = readPngDimensions(image, expected.src);
  assert(dimensions.width === expected.width && dimensions.height === expected.height,
    `${expected.src} dimensions are ${dimensions.width}x${dimensions.height}, expected ${expected.width}x${expected.height}`);
}

const maskable = icons.find((icon) => icon.src === '/kaira-maskable.svg');
assert(maskable && maskable.type === 'image/svg+xml' && String(maskable.purpose).split(/\s+/).includes('maskable'),
  'manifest must declare the separate maskable SVG icon');
const maskableSvg = await readFile(publicFile('kaira-maskable.svg'), 'utf8');
assert(maskableSvg.includes('<svg') && maskableSvg.includes('viewBox="0 0 180 180"'),
  'maskable SVG must be a valid scalable Kaira mark');

const indexHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const officialLogoUrl = 'https://kaira-africa-frontend.onrender.com/kaira-logo.png?rev=20261224-official-logo';
for (const tag of [
  '<meta property="og:image" content="',
  '<meta property="og:image:secure_url" content="',
  '<meta name="twitter:image" content="',
]) {
  const start = indexHtml.indexOf(tag);
  assert(start >= 0 && indexHtml.slice(start, start + 500).includes(officialLogoUrl),
    `${tag} must reference the official Kaira Africa logo`);
}
assert(indexHtml.includes('name="twitter:image:alt"') && indexHtml.includes('Official 3D Kaira Africa logo'),
  'Twitter preview must have descriptive official-logo alt text');
assert(indexHtml.includes('property="og:image:width" content="1254"')
  && indexHtml.includes('property="og:image:height" content="1254"'),
  'social metadata must declare the official logo dimensions');

const shareLogo = await readFile(publicFile('kaira-logo.png'));
const shareDimensions = readPngDimensions(shareLogo, 'kaira-logo.png');
assert(shareDimensions.width === 1254 && shareDimensions.height === 1254,
  `official social logo dimensions are ${shareDimensions.width}x${shareDimensions.height}, expected 1254x1254`);
assert(shareLogo.length <= 2.5 * 1024 * 1024, 'official social logo must remain below 2.5 MiB for reliable crawler delivery');

const worker = await readFile(publicFile('sw.js'), 'utf8');
for (const asset of ['kaira-icon-192.png', 'kaira-icon-512.png', 'kaira-maskable.svg']) {
  assert(worker.includes(asset), `service worker must precache ${asset}`);
}
assert(/kaira-africa-shell-v\d+/.test(worker), 'service worker must declare a versioned shell cache');

console.log('PWA assets verified: manifest, 192/512 PNG icons, official 3D social logo metadata, maskable SVG, and service-worker precache.');

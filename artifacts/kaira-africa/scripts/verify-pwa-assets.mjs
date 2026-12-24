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

function readJpegDimensions(buffer, label) {
  assert(buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8, `${label} is not a valid JPEG file`);
  let offset = 2;
  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (buffer[offset] === 0xff) offset += 1;
    const marker = buffer[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if ([0x01, 0xd0, 0xd1, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7].includes(marker)) continue;
    if (offset + 2 > buffer.length) break;
    const segmentLength = buffer.readUInt16BE(offset);
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      assert(segmentLength >= 7 && offset + 7 <= buffer.length, `${label} has an invalid JPEG frame header`);
      return { height: buffer.readUInt16BE(offset + 3), width: buffer.readUInt16BE(offset + 5) };
    }
    offset += segmentLength;
  }
  throw new Error(`${label} is missing a supported JPEG frame header`);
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
const socialPreviewUrl = 'https://kaira-africa-frontend.onrender.com/kaira-social-preview-1200x630.jpg';
for (const tag of [
  '<meta property="og:image" content="',
  '<meta property="og:image:secure_url" content="',
  '<meta name="twitter:image" content="',
]) {
  const tagStart = indexHtml.indexOf(tag);
  assert(tagStart >= 0 && indexHtml.slice(tagStart, tagStart + 500).includes(socialPreviewUrl),
    `${tag} must reference the public Kaira Africa landscape social preview`);
}
assert(indexHtml.includes('name="twitter:image:alt"') && indexHtml.includes('Kaira Africa landscape business-management platform social preview'),
  'Twitter preview must have descriptive landscape social-preview alt text');
assert(indexHtml.includes('property="og:image:width" content="1200"')
  && indexHtml.includes('property="og:image:height" content="630"'),
  'social metadata must declare the 1200x630 landscape preview dimensions');

const socialPreview = await readFile(publicFile('kaira-social-preview-1200x630.jpg'));
const socialDimensions = readJpegDimensions(socialPreview, 'kaira-social-preview-1200x630.jpg');
assert(socialDimensions.width === 1200 && socialDimensions.height === 630,
  `landscape social preview dimensions are ${socialDimensions.width}x${socialDimensions.height}, expected 1200x630`);
assert(socialPreview.length <= 2.5 * 1024 * 1024, 'landscape social preview must remain below 2.5 MiB for reliable crawler delivery');

const worker = await readFile(publicFile('sw.js'), 'utf8');
for (const asset of ['kaira-icon-192.png', 'kaira-icon-512.png', 'kaira-maskable.svg']) {
  assert(worker.includes(asset), `service worker must precache ${asset}`);
}
assert(/kaira-africa-shell-v\d+/.test(worker), 'service worker must declare a versioned shell cache');

console.log('PWA assets verified: manifest, 192/512 PNG icons, landscape JPEG social-preview metadata, maskable SVG, and service-worker precache.');

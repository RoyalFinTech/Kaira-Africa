import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

function readJpegDimensions(buffer) {
  assert.equal(buffer[0], 0xff, 'Social preview must start with JPEG SOI marker');
  assert.equal(buffer[1], 0xd8, 'Social preview must start with JPEG SOI marker');
  let offset = 2;
  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) { offset += 1; continue; }
    while (buffer[offset] === 0xff) offset += 1;
    const marker = buffer[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if ([0x01, 0xd0, 0xd1, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7].includes(marker)) continue;
    const segmentLength = buffer.readUInt16BE(offset);
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      return { width: buffer.readUInt16BE(offset + 5), height: buffer.readUInt16BE(offset + 3) };
    }
    offset += segmentLength;
  }
  throw new Error('Social preview JPEG is missing its frame dimensions');
}

const baseUrl = (process.env.KAIRA_BASE_URL || 'https://kaira-africa-frontend.onrender.com').replace(/\/$/, '');
const outputDir = process.env.KAIRA_SMOKE_OUTPUT || '/tmp/kaira-branding-smoke';
const playwrightModule = process.env.PLAYWRIGHT_MODULE || 'playwright';
const { chromium } = await import(playwrightModule);

async function sleep(ms) {
  await new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

async function assertRoyalFinTechCredit(page, label) {
  const credit = page.locator('[data-testid="royal-fintech-credit"]');
  await credit.waitFor({ state: 'visible', timeout: 10_000 });
  const link = credit.locator('a[data-testid="royal-fintech-link"]');
  assert.equal(await link.count(), 1, label + ': exactly one Royal FinTech link must be rendered');
  assert.equal(await link.getAttribute('href'), 'https://royalfintechwebsite.onrender.com/', label + ': company link must point to the official Royal FinTech website');
  assert.equal(await link.getAttribute('target'), '_blank', label + ': company website must open in a new tab');
  assert.match(await link.getAttribute('rel') || '', /noopener/, label + ': external link must protect the opener context');
  assert.equal((await link.innerText()).trim(), 'Royal FinTech Company', label + ': company name must be visible and clickable');
  console.log(label + ' ROYAL FINTECH CREDIT VERIFIED');
}

async function assertPrintDocumentReady(page, id) {
  await page.emulateMedia({ media: 'print' });
  const styles = await page.locator('#' + id).evaluate((target) => {
    const logo = target.querySelector('img.kaira-print-logo');
    return {
      display: window.getComputedStyle(target).display,
      visibility: window.getComputedStyle(target).visibility,
      logoDisplay: logo ? window.getComputedStyle(logo).display : '',
      logoVisibility: logo ? window.getComputedStyle(logo).visibility : '',
      logoNaturalWidth: logo?.naturalWidth || 0,
      companyName: target.querySelector('.kaira-print-company h1')?.textContent?.trim() || '',
      footer: target.querySelector('.kaira-print-footer')?.textContent || '',
    };
  });
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  assert.equal(styles.display, 'block', id + ' must be visible in browser print media');
  assert.equal(styles.visibility, 'visible', id + ' must not inherit hidden app visibility in print media');
  assert.equal(styles.logoDisplay, 'block', id + ' logo must be displayed in print media');
  assert.equal(styles.logoVisibility, 'visible', id + ' logo must be visible in print media');
  assert.ok(styles.logoNaturalWidth > 0, id + ' logo must be decoded before printing');
  return styles;
}

async function waitForDeployedSplashBundle() {
  const deadline = Date.now() + 10 * 60 * 1000;
  const expectedCommit = process.env.KAIRA_EXPECTED_COMMIT;
  let lastProblem = 'The new splash bundle has not been published yet.';

  while (Date.now() < deadline) {
    try {
      if (expectedCommit) {
        const buildInfoUrl = new URL('/kaira-build.json', baseUrl);
        buildInfoUrl.searchParams.set('build-smoke', String(Date.now()));
        const buildInfoResponse = await fetch(buildInfoUrl, { cache: 'no-store' });
        assert.equal(buildInfoResponse.status, 200, 'Render build marker must return HTTP 200');
        const buildInfo = await buildInfoResponse.json();
        if (buildInfo.commit !== expectedCommit) {
          lastProblem = `Render is still serving commit ${buildInfo.commit}; waiting for ${expectedCommit}.`;
          await sleep(10_000);
          continue;
        }
        console.log('EXACT RENDER COMMIT VERIFIED:', buildInfo.commit);
      }
      const htmlResponse = await fetch(`${baseUrl}/?branding-smoke=${Date.now()}`, { cache: 'no-store' });
      assert.equal(htmlResponse.status, 200, 'Frontend root must return HTTP 200');
      const html = await htmlResponse.text();

      // Verify the exact public social-preview contract consumed by WhatsApp and
      // other link unfurlers, not merely that the app's in-page logo can render.
      const socialImageMatch = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
      const secureSocialImageMatch = html.match(/<meta\s+property=["']og:image:secure_url["']\s+content=["']([^"']+)["']/i);
      const twitterImageMatch = html.match(/<meta\s+name=["']twitter:image["']\s+content=["']([^"']+)["']/i);
      assert.ok(socialImageMatch, 'Public HTML must include an Open Graph image URL');
      assert.ok(secureSocialImageMatch, 'Public HTML must include a secure Open Graph image URL');
      assert.ok(twitterImageMatch, 'Public HTML must include a Twitter image URL');
      const socialImageUrl = new URL(socialImageMatch[1], baseUrl);
      assert.equal(socialImageUrl.href, baseUrl + '/kaira-social-preview-1200x630.jpg', 'Social preview must use the stable, query-free official logo URL');
      assert.equal(secureSocialImageMatch[1], socialImageUrl.href, 'Secure Open Graph image must match og:image');
      assert.equal(twitterImageMatch[1], socialImageUrl.href, 'Twitter image must match og:image');
      const socialImageResponse = await fetch(socialImageUrl, { cache: 'no-store' });
      assert.equal(socialImageResponse.status, 200, 'Exact social-preview image URL must return HTTP 200');
      assert.match(socialImageResponse.headers.get('content-type') || '', /image\/jpeg/i, 'Social-preview image must be served as JPEG');
      const socialImageBytes = Buffer.from(await socialImageResponse.arrayBuffer());
      const socialDimensions = readJpegDimensions(socialImageBytes);
      assert.equal(socialDimensions.width, 1200, 'Landscape social-preview image width must be 1200px');
      assert.equal(socialDimensions.height, 630, 'Landscape social-preview image height must be 630px');
      console.log('PUBLIC SOCIAL PREVIEW VERIFIED:', JSON.stringify({
        imageUrl: socialImageUrl.href,
        bytes: socialImageBytes.length,
        width: socialDimensions.width,
        height: socialDimensions.height,
      }));

      const scriptMatch = html.match(/src=["']([^"']+\.js(?:\\?[^"']*)?)["']/);
      assert.ok(scriptMatch, 'Production HTML must contain the built JavaScript entry point');

      const entryUrl = new URL(scriptMatch[1], baseUrl);
      const entryResponse = await fetch(entryUrl, { cache: 'no-store' });
      assert.equal(entryResponse.status, 200, 'Built JavaScript entry point must load');
      const entry = await entryResponse.text();
      const chunkMatch = entry.match(/SplashScreen-[A-Za-z0-9_-]+\.js/);
      assert.ok(chunkMatch, 'Built JavaScript must contain a lazy-loaded splash chunk');

      const chunkUrl = new URL(chunkMatch[0], entryUrl);
      const chunkResponse = await fetch(chunkUrl, { cache: 'no-store' });
      assert.equal(chunkResponse.status, 200, 'New splash chunk must load');
      const chunk = await chunkResponse.text();

      if (
        chunk.includes('Loading your business tools') &&
        chunk.includes('Preparing your workspace') &&
        chunk.includes('Almost ready')
      ) {
        console.log('LIVE BUNDLE: confirmed the newly versioned splash animation is deployed:', chunkUrl.href);
        return;
      }
      lastProblem = 'The frontend is still serving an older splash chunk.';
    } catch (error) {
      lastProblem = error instanceof Error ? error.message : String(error);
    }
    await sleep(10_000);
  }

  throw new Error(`Timed out waiting for the new Render build: ${lastProblem}`);
}

async function verifyLogo(page, label, screenshotPath, surface) {
  const logo = page.locator(`[data-kaira-branding="${surface}"] img[alt="Kaira Africa"]`).first();
  await logo.waitFor({ state: 'visible', timeout: 15_000 });
  await logo.evaluate(async (img) => {
    if (!img.complete || img.naturalWidth === 0) {
      await new Promise((resolvePromise, rejectPromise) => {
        img.addEventListener('load', resolvePromise, { once: true });
        img.addEventListener('error', () => rejectPromise(new Error('Kaira official logo image failed to load')), { once: true });
      });
    }
  });

  const stats = await logo.evaluate((img) => {
    const style = window.getComputedStyle(img);
    const rect = img.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Canvas is unavailable for logo-content inspection');
    context.drawImage(img, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let opaquePixels = 0;
    let nonWhitePixels = 0;
    let coloredPixels = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const alpha = pixels[i + 3];
      if (alpha < 16) continue;
      opaquePixels++;
      const red = pixels[i];
      const green = pixels[i + 1];
      const blue = pixels[i + 2];
      if (Math.min(red, green, blue) < 245) nonWhitePixels++;
      if (Math.max(red, green, blue) - Math.min(red, green, blue) > 12) coloredPixels++;
    }
    return {
      src: img.currentSrc,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      visibleWidth: Math.round(rect.width),
      visibleHeight: Math.round(rect.height),
      display: style.display,
      visibility: style.visibility,
      opacity: Number(style.opacity),
      filter: style.filter,
      nonWhiteRatio: opaquePixels ? nonWhitePixels / opaquePixels : 0,
      coloredRatio: opaquePixels ? coloredPixels / opaquePixels : 0,
    };
  });

  const logoUrl = new URL(stats.src, baseUrl);
  assert.ok(logoUrl.pathname.endsWith('/kaira-logo.png'), `${label}: logo must use the official public static Kaira logo; got ${stats.src}`);
  assert.ok(stats.naturalWidth > 0 && stats.naturalHeight > 0, `${label}: image natural dimensions must be non-zero`);
  assert.ok(stats.visibleWidth >= 100 && stats.visibleHeight >= 50, `${label}: logo must occupy visible layout space: ${JSON.stringify(stats)}`);
  assert.equal(stats.display, 'block', `${label}: logo display must be block`);
  assert.equal(stats.visibility, 'visible', `${label}: logo must be visible`);
  assert.ok(stats.opacity > 0.9, `${label}: logo opacity must be at least 0.9`);
  assert.equal(stats.filter, 'none', `${label}: logo must not have destructive CSS filters`);
  assert.ok(stats.nonWhiteRatio > 0.005, `${label}: source image appears blank/white; pixel ratio ${stats.nonWhiteRatio}`);
  assert.ok(stats.coloredRatio > 0.002, `${label}: source image has no meaningful color variation; ratio ${stats.coloredRatio}`);

  await page.screenshot({ path: screenshotPath, fullPage: true });
  console.log(`${label} LOGO VERIFIED:`, JSON.stringify(stats));
}

await mkdir(outputDir, { recursive: true });

// Validate the actual public file first, bypassing the browser cache.
const assetResponse = await fetch(`${baseUrl}/kaira-logo.png?rev=20261009-2&asset-smoke=${Date.now()}`, { cache: 'no-store' });
assert.equal(assetResponse.status, 200, 'Official logo asset must return HTTP 200');
assert.match(assetResponse.headers.get('content-type') || '', /image\/png/i, 'Official logo asset must be served as PNG');
const assetBytes = Buffer.from(await assetResponse.arrayBuffer());
assert.ok(assetBytes.length > 20_000, `Official logo file looks unexpectedly small: ${assetBytes.length} bytes`);
assert.equal(assetBytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Official logo must be a valid PNG');
const assetWidth = assetBytes.readUInt32BE(16);
const assetHeight = assetBytes.readUInt32BE(20);
assert.ok(assetWidth >= 100 && assetHeight >= 100, `Official logo dimensions are unexpectedly small: ${assetWidth}×${assetHeight}`);
console.log('PUBLIC LOGO ASSET VERIFIED:', JSON.stringify({ status: assetResponse.status, bytes: assetBytes.length, width: assetWidth, height: assetHeight }));

// Wait for Render to publish this specific commit before testing browser rendering.
await waitForDeployedSplashBundle();

// Verify the production PWA contract before opening the browser.
const manifestResponse = await fetch(`${baseUrl}/manifest.webmanifest?pwa-smoke=${Date.now()}`, { cache: 'no-store' });
assert.equal(manifestResponse.status, 200, 'PWA manifest must return HTTP 200');
const manifest = await manifestResponse.json();
assert.equal(manifest.name, 'Kaira Africa', 'PWA manifest must use the Kaira Africa app name');
assert.equal(manifest.display, 'standalone', 'PWA must request standalone app display');
assert.equal(manifest.start_url, '/', 'PWA must launch at the Kaira splash route');
assert.ok(Array.isArray(manifest.icons) && manifest.icons.some((icon) => icon.src === '/favicon.svg'), 'PWA manifest must include the Kaira vector brand icon');
assert.ok(manifest.icons.some((icon) => icon.src === '/kaira-icon-512.png' && icon.sizes === '512x512' && icon.type === 'image/png'), 'PWA manifest must include the official 512px Kaira installed-app icon');
const installedLogoResponse = await fetch(baseUrl + '/kaira-icon-512.png?pwa-icon-smoke=' + Date.now(), { cache: 'no-store' });
assert.equal(installedLogoResponse.status, 200, 'Installed-app Kaira icon must return HTTP 200');
assert.match(installedLogoResponse.headers.get('content-type') || '', /image\/png/i, 'Installed-app Kaira icon must be PNG');
const pwaIconResponse = await fetch(`${baseUrl}/favicon.svg?pwa-smoke=${Date.now()}`, { cache: 'no-store' });
assert.equal(pwaIconResponse.status, 200, 'PWA Kaira icon must return HTTP 200');
assert.match(pwaIconResponse.headers.get('content-type') || '', /image\/svg\+xml/i, 'PWA Kaira icon must be served as SVG');
const workerResponse = await fetch(`${baseUrl}/sw.js?pwa-smoke=${Date.now()}`, { cache: 'no-store' });
assert.equal(workerResponse.status, 200, 'PWA service worker must return HTTP 200');
const workerSource = await workerResponse.text();
assert.ok(workerSource.includes("url.pathname.includes('/api/')"), 'PWA worker must explicitly exclude API data from caching');
assert.ok(workerSource.includes("request.mode === 'navigate'"), 'PWA worker must provide the offline navigation shell');
console.log('PWA MANIFEST, BRAND ICON AND SERVICE WORKER VERIFIED:', JSON.stringify({ name: manifest.name, display: manifest.display, icon: manifest.icons[0].src }));


// Verify the newly generated local hero assets are published with the app build.
for (const heroPath of ['kaira-dashboard-hero.webp', 'kaira-pin-login-hero.webp']) {
  const response = await fetch(baseUrl + '/' + heroPath + '?asset-smoke=' + Date.now(), { cache: 'no-store' });
  assert.equal(response.status, 200, heroPath + ' must return HTTP 200');
  assert.match(response.headers.get('content-type') || '', /image\/webp/i, heroPath + ' must be served as WebP');
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.ok(bytes.length > 4_000, heroPath + ' must contain real generated image data');
  console.log('GENERATED HERO ASSET VERIFIED:', JSON.stringify({ heroPath, bytes: bytes.length }));
}

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 1,
  });
  await context.addInitScript(() => {
    localStorage.removeItem('kaira_onboarding_done');
    localStorage.removeItem('kaira_token');
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto(`${baseUrl}/?splash-smoke=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await assertRoyalFinTechCredit(page, 'Splash screen');
  await verifyLogo(page, 'SPLASH SCREEN', resolve(outputDir, 'splash-screen.png'), 'splash');

  const progressBar = page.locator('[role="progressbar"][data-splash-started-at]');
  const startedAtText = await progressBar.getAttribute('data-splash-started-at');
  assert.ok(startedAtText, 'Splash should expose its real start time for timing verification');
  const timingStartedAt = Number(startedAtText);
  assert.ok(Number.isFinite(timingStartedAt) && timingStartedAt > 0, 'Splash start timestamp must be valid');

  // New/unrecognized browsers retain the onboarding flow after the short brand splash.
  await page.waitForURL((url) => url.pathname === '/onboarding', { timeout: 6_000 });
  await assertRoyalFinTechCredit(page, 'Onboarding');
  const totalSplashMs = Date.now() - timingStartedAt;
  assert.ok(totalSplashMs >= 1_200 && totalSplashMs <= 5_000, `Splash timing must be around 1.5–2 seconds; observed ${totalSplashMs}ms`);
  console.log('SPLASH TIMING VERIFIED:', `${totalSplashMs}ms before onboarding`);

  await verifyLogo(page, 'FIRST ONBOARDING SCREEN', resolve(outputDir, 'onboarding-screen.png'), 'onboarding');

  // A browser that remembers a user must go to the PIN screen after splash,
  // even if its onboarding marker is missing. The phone is shown masked.
  await page.evaluate(() => {
    localStorage.setItem('kaira_last_phone', '+220871234567');
    localStorage.removeItem('kaira_onboarding_done');
  });
  await page.goto(`${baseUrl}/?returning-user-smoke=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForURL((url) => url.pathname === '/login/pin', { timeout: 6_000 });
  await page.getByRole('heading', { name: 'Your business is waiting.' }).waitFor({ state: 'visible', timeout: 10_000 });
  await page.getByText('Account ending •••• 4567').waitFor({ state: 'visible', timeout: 10_000 });
  await page.getByLabel('Six-digit sign-in PIN. Tap to enter digits.').waitFor({ state: 'visible', timeout: 10_000 });
  console.log('RETURNING-USER SPLASH-TO-PIN ROUTE AND MASKED ACCOUNT VERIFIED.');
  await page.evaluate(() => localStorage.removeItem('kaira_last_phone'));

  // Verify the actual login hero photo and the explicit Gambian flag rendering.
  const heroResponsePromise = page.waitForResponse(
    (response) => response.url().includes('images.unsplash.com/photo-1521737711867-e3b97375f902') && response.status() === 200,
    { timeout: 20_000 },
  );
  await page.goto(`${baseUrl}/login?hero-smoke=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await assertRoyalFinTechCredit(page, 'Phone login');
  await page.getByRole('heading', { name: 'Enter your phone number' }).waitFor({ state: 'visible', timeout: 15_000 });
  const heroResponse = await heroResponsePromise;
  assert.equal(heroResponse.status(), 200, 'Business-office hero image must load successfully');
  const heroPanel = page.locator('div[style*="images.unsplash.com/photo-1521737711867-e3b97375f902"]').first();
  const heroStats = await heroPanel.evaluate((element) => {
    const style = window.getComputedStyle(element);
    return { backgroundImage: style.backgroundImage, backgroundSize: style.backgroundSize, backgroundPosition: style.backgroundPosition };
  });
  assert.ok(heroStats.backgroundImage.includes('images.unsplash.com'), `Login hero must use the business background image: ${JSON.stringify(heroStats)}`);
  assert.ok(heroStats.backgroundSize.split(',').every((layer) => layer.trim() === 'cover'), `Every login hero background layer must cover the whole panel: ${JSON.stringify(heroStats)}`);
  const countrySelector = page.getByRole('combobox', { name: 'Select your country' });
  await countrySelector.waitFor({ state: 'visible', timeout: 10_000 });
  const countrySelectorText = await countrySelector.innerText();
  assert.match(countrySelectorText, /Gambia/, 'Gambia must remain the default selected country');
  assert.match(countrySelectorText, /\+220/, 'Default country selector must show Gambia calling code');
  await page.screenshot({ path: resolve(outputDir, 'login-phone-screen.png'), fullPage: true });
  console.log('LOGIN HERO AND DEFAULT COUNTRY SELECTOR VERIFIED:', JSON.stringify({ heroStatus: heroResponse.status(), heroStats, countrySelectorText }));

  // A direct open/refresh on /onboarding must return to splash first.
  await page.evaluate(() => sessionStorage.removeItem('kaira_splash_complete'));
  await page.goto(`${baseUrl}/admin?royal-fintech-credit-smoke=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await assertRoyalFinTechCredit(page, 'Admin login');

  await page.goto(`${baseUrl}/onboarding?direct-entry-smoke=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForURL((url) => url.pathname === '/', { timeout: 10_000 });
  const secondSplash = page.locator('[role="progressbar"][data-splash-started-at]');
  await secondSplash.waitFor({ state: 'visible', timeout: 10_000 });
  await page.waitForURL((url) => url.pathname === '/onboarding', { timeout: 12_000 });
  console.log('DIRECT ONBOARDING ENTRY VERIFIED: direct /onboarding passed through splash before onboarding.');

  // Verify the real mobile breakpoint at a common Android viewport.
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobileContext.newPage();
  const mobileErrors = [];
  mobilePage.on('pageerror', (error) => mobileErrors.push(error.message));
  await mobilePage.goto(`${baseUrl}/login?mobile-branding-smoke=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await mobilePage.getByRole('heading', { name: 'Enter your phone number' }).waitFor({ state: 'visible', timeout: 15_000 });
  const mobileBanner = mobilePage.locator('section[aria-label="Kaira Africa business platform"]');
  await mobileBanner.waitFor({ state: 'visible', timeout: 10_000 });
  const mobileLogo = mobileBanner.locator('img[alt="Kaira Africa"]');
  await mobileLogo.waitFor({ state: 'visible', timeout: 10_000 });
  // Visibility is not the same as image readiness. Wait for the CDN image to
  // finish loading before asserting naturalWidth to avoid a transient false failure.
  await mobilePage.waitForFunction(() => {
    const img = document.querySelector('section[aria-label="Kaira Africa business platform"] img[alt="Kaira Africa"]');
    return img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;
  }, null, { timeout: 10_000 });
  const mobileLogoStats = await mobileLogo.evaluate((img) => {
    const rect = img.getBoundingClientRect();
    return { width: rect.width, height: rect.height, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight };
  });
  assert.ok(mobileLogoStats.width >= 60 && mobileLogoStats.height >= 60, `Mobile banner logo should remain clearly visible: ${JSON.stringify(mobileLogoStats)}`);
  assert.ok(mobileLogoStats.naturalWidth > 0 && mobileLogoStats.naturalHeight > 0, 'Mobile banner logo asset must load');
  for (const feature of ['CRM', 'Inventory', 'Analytics', 'AI Reports']) {
    await mobileBanner.getByText(feature, { exact: true }).waitFor({ state: 'visible', timeout: 5_000 });
  }
  const mobileLayout = await mobilePage.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    viewportHeight: window.innerHeight,
    bodyHeight: document.documentElement.scrollHeight,
  }));
  assert.ok(mobileLayout.documentWidth <= mobileLayout.viewportWidth, `Mobile login must not overflow horizontally: ${JSON.stringify(mobileLayout)}`);
  assert.deepEqual(mobileErrors, [], `Mobile browser runtime errors: ${mobileErrors.join(' | ')}`);
  await mobilePage.screenshot({ path: resolve(outputDir, 'login-mobile-screen.png'), fullPage: true });
  console.log('MOBILE LOGIN RESPONSIVE UI VERIFIED:', JSON.stringify({ mobileLogoStats, mobileLayout, features: ['CRM', 'Inventory', 'Analytics', 'AI Reports'] }));

  // Returning-user PIN, registration setup, profile recovery, navigation and mobile smoke tests.
  // All auth/data API calls in this block are intercepted, so no production
  // users, PINs, ledger entries or business records are created or modified.
  const pinContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  await pinContext.addInitScript(() => {
    localStorage.setItem('kaira_onboarding_done', 'true');
  });
  const pinPage = await pinContext.newPage();
  const pinErrors = [];
  const pinConsoleErrors = [];
  const unhandledApiRequests = [];
  pinPage.on('pageerror', (error) => pinErrors.push(error.message));
  pinPage.on('console', (message) => {
    if (message.type() === 'error') pinConsoleErrors.push(message.text());
  });

  const pinLoginRequests = [];
  const pinSetRequests = [];
  const inventoryCreateRequests = [];
  const dailyLedgerCreateRequests = [];
  const inventoryImageRequests = [];
  const inventoryAdjustmentRequests = [];
  const inventoryFixtureProducts = [];
  const crmCustomerRequests = [];
  const crmPhotoRequests = [];
  const crmPhotoDeleteRequests = [];
  const crmInteractionRequests = [];
  const crmFixtureCustomers = [];
  const profileAvatarRequests = [];
  let profileAvatarDeleteCount = 0;
  let failNextProfileAvatarUpload = false;
  let pinEnabled = false;
  const nowIso = new Date().toISOString();
  const visualBusiness = {
    id: 'business_visual_smoke',
    name: 'Visual Smoke Shop',
    type: 'retail',
    industry: 'retail',
    country: 'The Gambia',
    city: 'Banjul',
    phone: '+220871234567',
    email: 'fatou@example.gm',
    website: null,
    description: 'Visual browser-test fixture',
    logoUrl: null,
    address: 'Banjul',
    teamSize: '1-5',
    status: 'active',
    createdAt: nowIso,
  };
  const visualUser = {
    id: 'user_visual_smoke',
    email: 'fatou@example.gm',
    firstName: 'Fatou',
    lastName: 'Jallow',
    phone: '+220871234567',
    avatarUrl: null,
    role: 'owner',
    businessId: visualBusiness.id,
    createdAt: nowIso,
    lastLoginAt: null,
  };
  let failNextReceiptLogoUpload = false;
  let receiptBrandingFixture = {
    companyName: visualBusiness.name,
    address: visualBusiness.address,
    phone: visualBusiness.phone,
    email: visualBusiness.email,
    website: "",
    footerNote: "Thank you for your business.",
    showReceiptNumber: true,
    showCustomerDetails: true,
    logoUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
    hasLogo: true,
  };
  const premiumTransactionFixture = {
    id: "transaction-visual-smoke",
    reference: "TXN-SMOKE-001",
    amount: 1250,
    currency: "GMD",
    type: "payment",
    status: "completed",
    customerId: null,
    customerName: "Smoke Customer",
    description: "Smoke-test customer payment",
    paymentMethod: "bank_transfer",
    notes: "Fixture transaction only",
    attachmentUrl: null,
    createdAt: nowIso,
    completedAt: nowIso,
    updatedAt: nowIso,
  };
  const dailyEntryFixture = {
    id: "ledger-visual-smoke",
    entryType: "sale",
    description: "Smoke-test sale",
    category: "Sales",
    amount: 1250,
    balance: null,
    currency: "GMD",
    customerName: "Smoke Customer",
    productId: null,
    quantity: 1,
    dueDate: null,
    status: "recorded",
    recordedDate: nowIso.slice(0, 10),
    recordedTime: "10:30",
    paymentMethod: "bank_transfer",
    remarks: "Browser smoke fixture only",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const corsHeaders = {
    'access-control-allow-origin': baseUrl,
    'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'access-control-allow-headers': 'authorization,content-type',
    'access-control-allow-credentials': 'true',
    vary: 'Origin',
    'content-type': 'application/json; charset=utf-8',
  };

  await pinPage.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const pathname = url.pathname;
    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }

    if (pathname.endsWith('/api/auth/login-pin') && method === 'POST') {
      pinLoginRequests.push(JSON.parse(request.postData() || '{}'));
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({ token: 'usr_visual_smoke_token', isNewUser: false, user: visualUser }),
      });
      return;
    }

    if (pathname.endsWith('/api/auth/register-without-otp') && method === 'POST') {
      // Known returning user with PIN: test the real redirect decision without
      // creating a production OTP or touching a real user record.
      await route.fulfill({
        status: 409,
        headers: corsHeaders,
        body: JSON.stringify({
          error: {
            code: 'pin_login_required',
            message: 'This number already has PIN sign-in enabled. Continue with your six-digit PIN instead.',
          },
        }),
      });
      return;
    }

    if (pathname.endsWith('/api/auth/pin-status') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ enabled: pinEnabled }) });
      return;
    }

    if (pathname.endsWith('/api/auth/set-pin') && method === 'POST') {
      pinSetRequests.push(JSON.parse(request.postData() || '{}'));
      pinEnabled = true;
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }

    if (pathname.endsWith('/api/auth/me') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(visualUser) });
      return;
    }

    if (pathname.endsWith('/api/businesses/me') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(visualBusiness) });
      return;
    }
    if (pathname.endsWith('/api/businesses/me/stats') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({
        totalRevenue: 1250, revenueChange: 0, totalTransactions: 1, transactionsChange: 0,
        totalCustomers: crmFixtureCustomers.length, customersChange: 0, teamMembers: 1, teamChange: 0,
        recentTransactions: [premiumTransactionFixture], recentActivity: [],
      }) });
      return;
    }
    if (pathname.endsWith('/api/businesses/me/receipt-settings') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(receiptBrandingFixture) });
      return;
    }
    if (pathname.endsWith('/api/businesses/me/receipt-settings') && method === 'PATCH') {
      receiptBrandingFixture = { ...receiptBrandingFixture, ...JSON.parse(request.postData() || '{}') };
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(receiptBrandingFixture) });
      return;
    }
    if (pathname.endsWith('/api/businesses/me/receipt-logo') && method === 'POST') {
      if (failNextReceiptLogoUpload) {
        failNextReceiptLogoUpload = false;
        await route.fulfill({
          status: 503,
          headers: corsHeaders,
          body: JSON.stringify({ error: { code: 'receipt_storage_not_configured', message: 'Kaira Africa cannot save receipt logos because the API is missing SUPABASE_SERVICE_ROLE_KEY. Configure it on the Kaira Africa API service in Render.' } }),
        });
        return;
      }
      const input = JSON.parse(request.postData() || '{}');
      receiptBrandingFixture = { ...receiptBrandingFixture, logoUrl: input.dataUrl || null, hasLogo: Boolean(input.dataUrl) };
      await route.fulfill({ status: 201, headers: corsHeaders, body: JSON.stringify(receiptBrandingFixture) });
      return;
    }
    if (pathname.endsWith('/api/businesses/me/receipt-logo') && method === 'DELETE') {
      receiptBrandingFixture = { ...receiptBrandingFixture, logoUrl: null, hasLogo: false };
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(receiptBrandingFixture) });
      return;
    }
    if (pathname.endsWith('/api/notifications') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify([]) });
      return;
    }
    if (pathname.endsWith('/api/analytics/revenue-by-currency') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify([{ currency: 'GMD', total: 1250 }]) });
      return;
    }
    if (pathname.endsWith('/api/analytics/revenue') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({
        total: 1250, change: 0, changePercent: 0, data: [{ label: 'Today', value: 1250, previousValue: 0 }], topCustomers: [],
      }) });
      return;
    }
    if (pathname.endsWith('/api/analytics/customers') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ total: crmFixtureCustomers.length, change: 0, changePercent: 0, data: [], byCountry: [] }) });
      return;
    }
    if (pathname.endsWith('/api/analytics/transactions') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ total: 1, volume: 1250, change: 0, changePercent: 0, data: [{ label: 'Today', value: 1, previousValue: 0 }], byStatus: [{ label: 'Completed', value: 1, previousValue: 0 }], byType: [{ label: 'Payment', value: 1, previousValue: 0 }] }) });
      return;
    }
    if (pathname.endsWith('/api/customers') && method === 'GET') {
      const searchTerm = (url.searchParams.get('search') || '').toLowerCase();
      const all = crmFixtureCustomers.map((customer) => ({ ...customer, totalSpend: 0, transactionCount: 0 }));
      const matches = all.filter((customer) => JSON.stringify(customer).toLowerCase().includes(searchTerm));
      const page = Number(url.searchParams.get('page') || 1);
      const limit = Number(url.searchParams.get('limit') || 20);
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ customers: matches, total: matches.length, page, limit }) });
      return;
    }
    if (pathname.endsWith('/api/daily-ledger') && method === 'GET') {
      const startDate = url.searchParams.get('startDate') || nowIso.slice(0, 10);
      const endDate = url.searchParams.get('endDate') || startDate;
      const page = Number(url.searchParams.get('page') || 1);
      const pageSize = Number(url.searchParams.get('pageSize') || 50);
      const isPrintRequest = pageSize === 100;
      const total = isPrintRequest ? 101 : 1;
      const allEntries = isPrintRequest
        ? Array.from({ length: total }, (_, index) => ({
            ...dailyEntryFixture,
            id: 'ledger-print-' + (index + 1),
            description: 'Ledger print fixture ' + (index + 1),
            recordedDate: startDate,
          }))
        : [{ ...dailyEntryFixture, recordedDate: startDate }];
      const entries = allEntries.slice((page - 1) * pageSize, page * pageSize);
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({
        startDate, endDate, entries,
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
        summary: { sales: 1250, expenses: 0, outstandingDebt: 0, debtPayments: 0, otherIncome: 0, salesLessExpenses: 1250, totalRecords: total },
        dailyTrend: [{ date: startDate, sales: 1250, expenses: 0 }], expensesByCategory: [],
      }) });
      return;
    }
    if (pathname.endsWith('/api/daily-ledger') && method === 'POST') {
      const input = JSON.parse(request.postData() || '{}');
      dailyLedgerCreateRequests.push(input);
      await route.fulfill({ status: 201, headers: corsHeaders, body: JSON.stringify({ ...dailyEntryFixture, ...input, id: 'ledger-created-smoke' }) });
      return;
    }
    const dailyStatusRoute = pathname.match(/\/api\/daily-ledger\/([^/]+)\/status$/);
    if (dailyStatusRoute && method === 'PATCH') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ ...dailyEntryFixture, id: dailyStatusRoute[1], status: (JSON.parse(request.postData() || '{}')).status || 'paid' }) });
      return;
    }
    if (pathname.endsWith('/api/transactions') && method === 'GET') {
      const searchTerm = (url.searchParams.get('search') || '').toLowerCase();
      const status = url.searchParams.get('status');
      const type = url.searchParams.get('type');
      const matches = [premiumTransactionFixture].filter((tx) =>
        (!searchTerm || JSON.stringify(tx).toLowerCase().includes(searchTerm)) &&
        (!status || tx.status === status) && (!type || tx.type === type)
      );
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({
        transactions: matches, total: matches.length,
        page: Number(url.searchParams.get('page') || 1), limit: Number(url.searchParams.get('limit') || 20),
      }) });
      return;
    }
    if (pathname.endsWith('/api/transactions') && method === 'POST') {
      const input = JSON.parse(request.postData() || '{}');
      Object.assign(premiumTransactionFixture, input, { id: 'transaction-created-smoke', reference: 'TXN-CREATED-SMOKE', status: 'pending', createdAt: nowIso, updatedAt: nowIso, completedAt: null });
      await route.fulfill({ status: 201, headers: corsHeaders, body: JSON.stringify(premiumTransactionFixture) });
      return;
    }
    const txAttachmentRoute = pathname.match(/\/api\/transactions\/([^/]+)\/attachment$/);
    if (txAttachmentRoute && method === 'POST') {
      const input = JSON.parse(request.postData() || '{}');
      Object.assign(premiumTransactionFixture, { attachmentUrl: input.dataUrl || null, updatedAt: new Date().toISOString() });
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(premiumTransactionFixture) });
      return;
    }
    if (txAttachmentRoute && method === 'DELETE') {
      Object.assign(premiumTransactionFixture, { attachmentUrl: null, updatedAt: new Date().toISOString() });
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(premiumTransactionFixture) });
      return;
    }
    const txRoute = pathname.match(/\/api\/transactions\/([^/]+)$/);
    if (txRoute && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(premiumTransactionFixture) });
      return;
    }
    if (txRoute && method === 'PATCH') {
      Object.assign(premiumTransactionFixture, JSON.parse(request.postData() || '{}'), { updatedAt: new Date().toISOString() });
      if (premiumTransactionFixture.status === 'completed' && !premiumTransactionFixture.completedAt) premiumTransactionFixture.completedAt = nowIso;
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(premiumTransactionFixture) });
      return;
    }


    if (method === 'PATCH' && pathname.includes('/api/auth/')) {
      const input = JSON.parse(request.postData() || '{}');
      const updated = {
        ...visualUser,
        firstName: input.firstName || 'Awa',
        lastName: input.lastName || 'Jallow',
        businessId: null,
      };
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(updated) });
      return;
    }

    if (pathname.endsWith('/api/auth/logout') && method === 'POST') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }

    if (pathname.endsWith('/api/auth/profile/avatar') && method === 'POST') {
      if (failNextProfileAvatarUpload) {
        failNextProfileAvatarUpload = false;
        await route.fulfill({
          status: 503,
          headers: corsHeaders,
          body: JSON.stringify({
            error: {
              code: 'supabase_storage_not_configured',
              message: 'Profile photo storage is unavailable because the Kaira Africa API is missing SUPABASE_URL or its server-side Supabase Storage key.',
            },
          }),
        });
        return;
      }
      const input = JSON.parse(request.postData() || '{}');
      const dataUrl = typeof input.dataUrl === 'string' ? input.dataUrl : '';
      profileAvatarRequests.push({ dataUrlPrefix: dataUrl.slice(0, 30), bytes: dataUrl.includes(',') ? Buffer.from(dataUrl.split(',')[1], 'base64').byteLength : 0 });
      visualUser.avatarUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(visualUser) });
      return;
    }
    if (pathname.endsWith('/api/auth/profile/avatar') && method === 'DELETE') {
      profileAvatarDeleteCount++;
      visualUser.avatarUrl = null;
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(visualUser) });
      return;
    }

    if (pathname.endsWith('/api/crm/overview') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({
        customers: crmFixtureCustomers.map((customer) => ({ ...customer, totalSpend: 0, transactionCount: 0 })),
        interactions: crmInteractionRequests.map((item, index) => ({ id: 'crm-interaction-' + index, customerId: item.customerId, customerName: (crmFixtureCustomers.find((customer) => customer.id === item.customerId)?.firstName || 'Test') + ' ' + (crmFixtureCustomers.find((customer) => customer.id === item.customerId)?.lastName || 'Customer'), userName: 'Smoke Test', type: item.type, title: item.title, note: item.note, nextActionAt: item.nextActionAt || null, completedAt: null, createdAt: nowIso })),
        metrics: { totalCustomers: crmFixtureCustomers.length, activeCustomers: crmFixtureCustomers.filter((customer) => customer.status === 'active').length, openFollowUps: crmInteractionRequests.filter((item) => item.nextActionAt).length },
      }) });
      return;
    }
    if (pathname.endsWith('/api/crm/customers') && method === 'GET') {
      const searchTerm = (url.searchParams.get('search') || '').toLowerCase();
      const matches = crmFixtureCustomers.filter((customer) => JSON.stringify(customer).toLowerCase().includes(searchTerm));
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ customers: matches, total: matches.length }) });
      return;
    }
    if (pathname.endsWith('/api/crm/customers') && method === 'POST') {
      const input = JSON.parse(request.postData() || '{}');
      crmCustomerRequests.push({ method: 'POST', input });
      const created = { id: 'crm-customer-smoke', ...input, email: input.email || null, phone: input.phone || null, company: input.company || null, country: input.country || null, city: input.city || null, avatarUrl: null, profileData: input.profileData || {}, status: input.status || 'active', totalSpend: 0, transactionCount: 0, createdAt: nowIso, updatedAt: nowIso };
      crmFixtureCustomers.push(created);
      await route.fulfill({ status: 201, headers: corsHeaders, body: JSON.stringify(created) });
      return;
    }
    const crmCustomerRoute = pathname.match(/\/api\/crm\/customers\/([^/]+)$/);
    if (crmCustomerRoute && method === 'PUT') {
      const input = JSON.parse(request.postData() || '{}');
      crmCustomerRequests.push({ method: 'PUT', id: crmCustomerRoute[1], input });
      const customer = crmFixtureCustomers.find((item) => item.id === crmCustomerRoute[1]);
      if (!customer) { await route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ message: 'CRM fixture customer not found' }) }); return; }
      Object.assign(customer, input, { profileData: { ...(customer.profileData || {}), ...(input.profileData || {}) }, updatedAt: new Date().toISOString() });
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(customer) });
      return;
    }
    const crmPhotoRoute = pathname.match(/\/api\/crm\/customers\/([^/]+)\/photo$/);
    if (crmPhotoRoute && method === 'POST') {
      const input = JSON.parse(request.postData() || '{}');
      const dataUrl = typeof input.dataUrl === 'string' ? input.dataUrl : '';
      crmPhotoRequests.push({ id: crmPhotoRoute[1], isImageDataUrl: /^data:image\/(jpeg|png|webp);base64,/.test(dataUrl), bytes: dataUrl.includes(',') ? Buffer.from(dataUrl.split(',')[1], 'base64').byteLength : 0 });
      const customer = crmFixtureCustomers.find((item) => item.id === crmPhotoRoute[1]);
      if (!customer) { await route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ message: 'CRM fixture customer not found' }) }); return; }
      customer.avatarUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(customer) });
      return;
    }
    if (crmPhotoRoute && method === 'DELETE') {
      crmPhotoDeleteRequests.push(crmPhotoRoute[1]);
      const customer = crmFixtureCustomers.find((item) => item.id === crmPhotoRoute[1]);
      if (customer) customer.avatarUrl = null;
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(customer || {}) });
      return;
    }
    if (pathname.endsWith('/api/crm/interactions') && method === 'POST') {
      const input = JSON.parse(request.postData() || '{}');
      crmInteractionRequests.push(input);
      await route.fulfill({ status: 201, headers: corsHeaders, body: JSON.stringify({ id: 'crm-interaction-' + crmInteractionRequests.length, ...input, customerName: 'Test Customer', userName: 'Smoke Test', nextActionAt: input.nextActionAt || null, completedAt: null, createdAt: nowIso }) });
      return;
    }
    const crmCompleteRoute = pathname.match(/\/api\/crm\/interactions\/([^/]+)\/complete$/);
    if (crmCompleteRoute && method === 'PATCH') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ id: crmCompleteRoute[1], completedAt: nowIso }) });
      return;
    }

    if (pathname.endsWith('/api/inventory/products') && method === 'GET') {
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(inventoryFixtureProducts) });
      return;
    }

    if (pathname.endsWith('/api/inventory/products') && method === 'POST') {
      const input = JSON.parse(request.postData() || '{}');
      inventoryCreateRequests.push(input);
      const created = {
        id: 'product_visual_smoke',
        name: input.name,
        sku: input.sku,
        category: input.category || null,
        unit: input.unit || 'piece',
        quantity: input.quantity ?? 0,
        reorderLevel: input.reorderLevel ?? 5,
        unitCost: input.unitCost ?? 0,
        salePrice: input.salePrice ?? 0,
        currency: input.currency || 'GMD',
        active: true,
        imageUrl: null,
      };
      inventoryFixtureProducts.push(created);
      await route.fulfill({ status: 201, headers: corsHeaders, body: JSON.stringify(created) });
      return;
    }

    const imageRoute = pathname.match(/\/api\/inventory\/products\/([^/]+)\/image$/);
    if (imageRoute && method === 'POST') {
      const input = JSON.parse(request.postData() || '{}');
      const dataUrl = typeof input.dataUrl === 'string' ? input.dataUrl : '';
      const encoded = dataUrl.startsWith('data:image/jpeg;base64,') ? dataUrl.slice('data:image/jpeg;base64,'.length) : '';
      inventoryImageRequests.push({ productId: imageRoute[1], jpegDataUrl: dataUrl.startsWith('data:image/jpeg;base64,'), base64Length: encoded.length, imageBytes: Buffer.from(encoded, 'base64').byteLength });
      const product = inventoryFixtureProducts.find((item) => item.id === imageRoute[1]);
      if (!product) {
        await route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ message: 'Fixture product not found' }) });
        return;
      }
      const updated = { ...product, imageUrl: dataUrl };
      inventoryFixtureProducts.splice(inventoryFixtureProducts.indexOf(product), 1, updated);
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(updated) });
      return;
    }

    const inventoryDetailsRoute = pathname.match(/\/api\/inventory\/products\/([^/]+)\/details$/);
    if (inventoryDetailsRoute && method === 'GET') {
      const product = inventoryFixtureProducts.find((item) => item.id === inventoryDetailsRoute[1]);
      if (!product) {
        await route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ message: 'Fixture product not found' }) });
        return;
      }
      await route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({
        product,
        movements: inventoryAdjustmentRequests.map((movement, index) => ({
          id: 'movement_visual_smoke_' + index, type: movement.type,
          quantityDelta: ['damaged', 'expired', 'lost'].includes(movement.type) ? -movement.quantity : movement.quantity,
          movementDate: movement.movementDate, reason: movement.reason || 'Stock received',
          recordedByName: 'Fatou Jallow', linkedSale: null, relatedDailyLedgerEntryId: null,
        })),
        returnableSales: [],
      }) });
      return;
    }

    const movementRoute = pathname.match(/\/api\/inventory\/products\/([^/]+)\/movements$/);
    if (movementRoute && method === 'POST') {
      const input = JSON.parse(request.postData() || '{}');
      inventoryAdjustmentRequests.push({ productId: movementRoute[1], ...input });
      const product = inventoryFixtureProducts.find((item) => item.id === movementRoute[1]);
      if (!product) {
        await route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ message: 'Fixture product not found' }) });
        return;
      }
      const quantityDelta = ['damaged', 'expired', 'lost'].includes(input.type)
        || (input.type === 'adjustment' && input.adjustmentDirection === 'decrease')
        ? -Number(input.quantity) : Number(input.quantity);
      const updated = { ...product, quantity: product.quantity + quantityDelta };
      inventoryFixtureProducts.splice(inventoryFixtureProducts.indexOf(product), 1, updated);
      await route.fulfill({ status: 201, headers: corsHeaders, body: JSON.stringify({
        product: updated,
        movement: { id: 'movement_visual_smoke', type: input.type, quantityDelta, movementDate: input.movementDate, reason: input.reason || null },
      }) });
      return;
    }

    // The authenticated shell mounts several read-only widgets on every route.
    // Give these unrelated queries deterministic empty fixtures so they do not
    // generate false smoke failures or error toasts during navigation/reload.
    if (method === 'GET') {
      const readOnlyFixtures = [
        ['/api/work/time-entries/current', null],
        ['/api/team/invitations', []],
        ['/api/team', []],
        ['/api/customers/summary', {
          total: 0, totalCustomers: 0, active: 0, activeCustomers: 0,
          revenueByCurrency: [],
        }],
        ['/api/investment-plans', []],
        ['/api/businesses/me/preferences', {}],
        ['/api/savings/overview', {
          totalSaved: 0, totalInvested: 0, activePlans: 0, transactions: [],
        }],
        ['/api/reports', []],
        ['/api/activity', []],
        ['/api/ai/insights', { insights: [] }],
        ['/api/notifications/preferences', {
          inAppEnabled: false, emailEnabled: false, smsEnabled: false,
        }],
      ];
      const fixture = readOnlyFixtures.find(([path]) => pathname.endsWith(path));
      if (fixture) {
        await route.fulfill({
          status: 200,
          headers: corsHeaders,
          body: JSON.stringify(fixture[1]),
        });
        return;
      }
    }

    unhandledApiRequests.push({ method, pathname });
    await route.fulfill({
      status: 503,
      headers: corsHeaders,
      body: JSON.stringify({ error: 'smoke_fixture_unimplemented', message: 'This read-only smoke fixture is not configured for that endpoint.' }),
    });
  });

  const heroImageFailures = [];
  pinPage.on('requestfailed', (request) => {
    if (request.url().includes('kaira-pin-login-hero.webp') || request.url().includes('kaira-dashboard-hero.webp')) {
      heroImageFailures.push({ url: request.url(), error: request.failure()?.errorText || 'request failed' });
    }
  });
  await pinPage.goto(baseUrl + '/login/pin?pin-smoke=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await assertRoyalFinTechCredit(pinPage, 'Returning-user PIN login');
  await pinPage.getByRole('heading', { name: 'Your business is waiting.', exact: true }).waitFor({ state: 'visible', timeout: 15_000 });
  await pinPage.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())?.active), null, { timeout: 15_000 });
  console.log('PWA SERVICE WORKER REGISTRATION VERIFIED:', await pinPage.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.scope || ''));

  // Desktop: the native prompt is event-gated, but its in-app card must sit
  // against the right edge instead of being centered across the viewport.
  await pinPage.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, {
      prompt: async () => undefined,
      userChoice: Promise.resolve({ outcome: 'dismissed', platform: 'web' }),
    });
    window.dispatchEvent(event);
  });
  const desktopInstallPrompt = pinPage.getByTestId('kaira-install-prompt');
  await desktopInstallPrompt.waitFor({ state: 'visible', timeout: 5_000 });
  const desktopInstallBounds = await desktopInstallPrompt.boundingBox();
  assert.ok(desktopInstallBounds && desktopInstallBounds.x > 900, 'Desktop install prompt must be docked at the right edge: ' + JSON.stringify(desktopInstallBounds));
  assert.ok(desktopInstallBounds.x + desktopInstallBounds.width >= 1400, 'Desktop install prompt must finish close to the right viewport edge: ' + JSON.stringify(desktopInstallBounds));
  await desktopInstallPrompt.getByRole('button', { name: 'Dismiss install suggestion' }).click();
  console.log('DESKTOP INSTALL PROMPT RIGHT-EDGE POSITION VERIFIED:', JSON.stringify(desktopInstallBounds));

  // Android: even when Chromium has not emitted beforeinstallprompt, the
  // app must show a manual install guide instead of silently hiding the CTA.
  const mobileInstallContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  });
  const mobileInstallPage = await mobileInstallContext.newPage();
  await mobileInstallPage.goto(`${baseUrl}/login/pin?mobile-install-smoke=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  const mobileInstallPrompt = mobileInstallPage.getByTestId('kaira-install-prompt');
  await mobileInstallPrompt.waitFor({ state: 'visible', timeout: 10_000 });
  const mobileBrandLogo = mobileInstallPrompt.locator('img[alt="Kaira Africa"]');
  await mobileBrandLogo.waitFor({ state: 'visible', timeout: 5_000 });
  // Visibility can precede image decoding on a fresh mobile browser context.
  // Wait for the actual PNG to finish loading before asserting its dimensions.
  await mobileInstallPage.waitForFunction(() => {
    const img = document.querySelector('[data-testid="kaira-install-prompt"] img[alt="Kaira Africa"]');
    return img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0;
  }, { timeout: 10_000 });
  const mobileLogoVisible = await mobileBrandLogo.evaluate((img) => img.complete && img.naturalWidth > 0);
  assert.ok(mobileLogoVisible, 'Mobile install prompt must display the real Kaira Africa logo');
  await mobileInstallPrompt.getByTestId('kaira-install-action').click();
  await mobileInstallPage.getByRole('dialog', { name: 'Install Kaira on Android' }).waitFor({ state: 'visible', timeout: 5_000 });
  await mobileInstallPage.getByRole('dialog').getByText(/Chrome.*Install app.*Add to Home screen/i).waitFor({ state: 'visible', timeout: 5_000 });
  console.log('ANDROID MOBILE INSTALL FALLBACK AND OFFICIAL LOGO VERIFIED.');
  await mobileInstallContext.close();
  await pinPage.screenshot({ path: resolve(outputDir, 'pin-login-screen.png'), fullPage: true });
  const pinLogo = pinPage.locator('main img[alt="Kaira Africa"]');
  await pinLogo.waitFor({ state: 'visible', timeout: 10_000 });
  const pinLogoStats = await pinLogo.evaluate((img) => ({
    complete: img.complete,
    naturalWidth: img.naturalWidth,
    naturalHeight: img.naturalHeight,
    currentSrc: img.currentSrc,
    visibleWidth: Math.round(img.getBoundingClientRect().width),
    visibleHeight: Math.round(img.getBoundingClientRect().height),
  }));
  assert.ok(pinLogoStats.complete && pinLogoStats.naturalWidth > 0, 'Centered PIN card must display the official Kaira logo: ' + JSON.stringify(pinLogoStats));
  assert.ok(pinLogoStats.visibleWidth >= 100 && pinLogoStats.visibleHeight >= 40, 'Kaira logo must be clearly visible in the PIN card: ' + JSON.stringify(pinLogoStats));
  await pinPage.getByLabel('Six-digit sign-in PIN').waitFor({ state: 'visible', timeout: 10_000 });
  console.log('CENTERED PIN CARD AND SIX-DIGIT INPUT VERIFIED:', JSON.stringify(pinLogoStats));
  const networkSelector = pinPage.getByRole('combobox', { name: 'Gambian mobile network' });
  await networkSelector.click();
  await pinPage.getByRole('option', { name: /Africell/ }).click();
  const phoneInput = pinPage.getByLabel('National phone number');
  await phoneInput.fill('1234567');
  await pinPage.getByLabel('Six-digit sign-in PIN').fill('482951');

  // The sixth digit must submit PIN sign-in automatically; there is no Continue action.
  await pinPage.waitForURL((url) => url.pathname === '/dashboard', { timeout: 15_000 });
  await assertRoyalFinTechCredit(pinPage, 'Authenticated app footer');
  assert.equal(await pinPage.getByRole('button', { name: 'Continue to dashboard' }).count(), 0, 'PIN login must not require a Continue button');
  assert.equal(pinLoginRequests.length, 1, 'PIN sign-in must call the login endpoint once automatically after digit six');
  assert.equal(pinLoginRequests[0].pin, '482951', 'PIN sign-in must submit exactly the six-digit PIN');
  assert.equal(pinLoginRequests[0].phoneNumber, '+220871234567', 'PIN sign-in must submit the normalized country code, network prefix and seven subscriber digits');

  // When an existing PIN-enabled number is submitted from the phone screen,
  // the app should skip OTP and take the remembered phone to the PIN screen.
  await pinPage.goto(baseUrl + '/login?recovery=1&returning-pin-smoke=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await pinPage.getByRole('heading', { name: 'Enter your phone number' }).waitFor({ state: 'visible', timeout: 10_000 });
  await pinPage.getByLabel('Phone number').fill('1234567');
  await pinPage.getByRole('button', { name: 'Continue' }).click();
  await pinPage.waitForURL((url) => url.pathname === '/login/pin', { timeout: 10_000 });
  assert.equal(await pinPage.getByLabel('National phone number').count(), 0, 'Returning-user PIN screen should not require re-entering the phone number');
  assert.equal(await pinPage.getByTestId('remembered-pin-phone').innerText(), 'Account ending •••• 4567', 'Returning-user PIN screen must mask the remembered phone number');
  assert.equal(await pinPage.getByRole('heading', { name: /verification code/i }).count(), 0, 'Returning user with PIN must skip the OTP screen');
  await pinPage.getByLabel('Six-digit sign-in PIN').fill('482951');
  await pinPage.waitForURL((url) => url.pathname === '/dashboard', { timeout: 15_000 });
  assert.equal(pinLoginRequests.length, 2, 'Returning-user PIN sign-in should call the login endpoint after digit six');
  assert.equal(pinLoginRequests[1].pin, '482951', 'Returning-user PIN sign-in submits the entered six-digit PIN');
  assert.equal(pinLoginRequests[1].phoneNumber, '+220871234567', 'Returning-user PIN sign-in reuses the saved phone number');

  const dashboardHero = pinPage.locator('img[src="/kaira-dashboard-hero.webp"]');
  await dashboardHero.waitFor({ state: 'visible', timeout: 10_000 });
  const dashboardHeroStats = await dashboardHero.evaluate(async (img) => {
    const waitForImage = () => new Promise((resolve) => {
      const finish = () => resolve({
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        currentSrc: img.currentSrc,
      });
      img.addEventListener('load', finish, { once: true });
      img.addEventListener('error', finish, { once: true });
      window.setTimeout(finish, 5_000);
    });
    if (!img.complete) return await waitForImage();
    return {
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      currentSrc: img.currentSrc,
    };
  });
  assert.ok(dashboardHeroStats.complete && dashboardHeroStats.naturalWidth > 0, 'Dashboard hero must render real image pixels: ' + JSON.stringify({ dashboardHeroStats, heroImageFailures }));
  await pinPage.screenshot({ path: resolve(outputDir, 'dashboard-hero-desktop.png'), fullPage: true });
  console.log('PIN LOGIN AND DASHBOARD HERO VERIFIED:', JSON.stringify({ loginRequests: pinLoginRequests.length, dashboardHeroStats }));

  const sidebarProfileLink = pinPage.locator('a[href="/profile"]').first();
  await sidebarProfileLink.waitFor({ state: 'visible', timeout: 10_000 });
  await sidebarProfileLink.click();
  await pinPage.waitForURL((url) => url.pathname === '/profile', { timeout: 10_000 });
  await sleep(1_000);
  const profileRouteDiagnostics = await pinPage.evaluate(() => ({
    pathname: window.location.pathname,
    headings: Array.from(document.querySelectorAll('h1,h2,h3')).map((node) => node.textContent?.trim()).filter(Boolean),
    mainText: document.querySelector('main.min-w-0.flex-1')?.innerText?.slice(0, 1800) || '',
    alerts: Array.from(document.querySelectorAll('[role="alert"]')).map((node) => node.textContent?.trim()).filter(Boolean),
  }));
  await pinPage.screenshot({ path: resolve(outputDir, 'profile-route-diagnostics.png'), fullPage: true });
  console.log('PROFILE ROUTE DIAGNOSTICS:', JSON.stringify({ ...profileRouteDiagnostics, pinErrors, pinConsoleErrors, unhandledApiRequests }));
  assert.ok(
    profileRouteDiagnostics.headings.some((heading) => /profile/i.test(heading)),
    'Profile route must render a visible profile heading. Diagnostics: ' +
      JSON.stringify({ ...profileRouteDiagnostics, pinErrors, pinConsoleErrors }),
  );
  await pinPage.getByText('PIN sign-in', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
  assert.ok((await pinPage.locator('main.min-w-0.flex-1').innerText()).trim().length > 40, 'Profile must show useful content rather than a blank white page');
  await pinPage.getByLabel('New six-digit PIN').fill('482951');
  await pinPage.getByLabel('Confirm six-digit PIN').fill('482951');
  await pinPage.getByRole('button', { name: 'Set my PIN' }).click();
  await pinPage.getByText('Your PIN was saved successfully.').waitFor({ state: 'visible', timeout: 10_000 });
  await pinPage.getByText('PIN sign-in is enabled').waitFor({ state: 'visible', timeout: 10_000 });
  assert.equal(pinSetRequests.length, 1, 'Profile PIN setup should make one intercepted save request');
  assert.equal(pinSetRequests[0].pin, '482951', 'Initial profile PIN setup should submit the new PIN');

  // Updating a PIN must ask for the current PIN and submit the replacement.
  await pinPage.getByLabel('Current six-digit PIN').fill('482951');
  await pinPage.getByLabel('New six-digit PIN').fill('573824');
  await pinPage.getByLabel('Confirm six-digit PIN').fill('573824');
  await pinPage.getByRole('button', { name: 'Update PIN' }).click();
  await pinPage.getByText('Your PIN was saved successfully.').waitFor({ state: 'visible', timeout: 10_000 });
  assert.equal(pinSetRequests.length, 2, 'PIN update should make one additional intercepted save request');
  assert.equal(pinSetRequests[1].currentPin, '482951', 'PIN update must include the current PIN for server verification');
  assert.equal(pinSetRequests[1].pin, '573824', 'PIN update must include the replacement PIN');
  await pinPage.screenshot({ path: resolve(outputDir, 'profile-pin-settings.png'), fullPage: true });
  console.log('PROFILE NON-BLANK STATE, PIN CREATION AND PIN UPDATE VERIFIED');

  // Install the print spy in the current document and every future document.
  // Some navigation destinations may perform a full document navigation rather
  // than a client-side transition, so evaluate() alone is not persistent.
  const installPrintSpy = () => {
    window.__kairaPrintCalls = 0;
    window.__lastKairaPrintedDocument = null;
    window.print = () => {
      const target = document.querySelector('.kaira-print-target.kaira-print-active');
      const logo = target?.querySelector('img.kaira-print-logo');
      window.__lastKairaPrintedDocument = target ? {
        id: target.id,
        companyName: target.querySelector('.kaira-print-company h1')?.textContent?.trim() || '',
        logoSrc: logo?.getAttribute('src') || '',
        logoNaturalWidth: logo?.naturalWidth || 0,
        reference: target.querySelector('.kaira-print-document-heading')?.textContent || '',
        contentText: target.querySelector('.kaira-print-content')?.textContent || '',
        footer: target.querySelector('.kaira-print-footer')?.textContent || '',
      } : null;
      window.__kairaPrintCalls += 1;
    };
  };
  await pinPage.addInitScript(installPrintSpy);
  await pinPage.evaluate(installPrintSpy);
  const navigationTargets = [
    ['/dashboard', 'Dashboard'],
    ['/team', 'Team'],
    ['/customers', 'Customers'],
    ['/transactions', 'Transactions'],
    ['/daily-ledger', 'Daily Ledger'],
    ['/crm', 'CRM'],
    ['/inventory', 'Inventory'],
    ['/investments', 'Investment Planner'],
    ['/savings', 'Savings Tracker'],
    ['/analytics', 'Analytics'],
    ['/reports', 'Reports'],
    ['/activity', 'Activity'],
    ['/ai-reports', 'AI Reports'],
    ['/profile', 'Profile'],
    ['/receipt-branding', 'Receipt Branding'],
    ['/settings', 'Settings'],
  ];
  for (const [routePath, label] of navigationTargets) {
    const link = pinPage.locator('a[href="' + routePath + '"]').first();
    await link.waitFor({ state: 'visible', timeout: 10_000 });
    await link.click();
    await pinPage.waitForURL((url) => url.pathname === routePath, { timeout: 10_000 });
    await pinPage.locator('main.min-w-0.flex-1').waitFor({ state: 'visible', timeout: 10_000 });
    try {
      await pinPage.waitForFunction(() => {
        const main = document.querySelector('main.min-w-0.flex-1');
        return Boolean(main && main.innerText.trim().length > 20);
      }, null, { timeout: 10_000 });
    } catch (error) {
      const diagnostic = {
        routePath, url: pinPage.url(),
        headings: await pinPage.locator('h1,h2').allTextContents().catch(() => []),
        mainText: (await pinPage.locator('main.min-w-0.flex-1').innerText().catch(() => '')).trim().slice(0, 1800),
        alerts: await pinPage.locator('[role="alert"]').allTextContents().catch(() => []),
        unhandledApiRequests,
      };
      console.log('NAVIGATION RENDER DIAGNOSTICS:', JSON.stringify(diagnostic));
      throw new Error('Navigation to ' + label + ' did not render a non-empty main area: ' + String(error));
    }
    const expectedPageMarkers = {
      '/crm': () => pinPage.getByRole('heading', { name: 'Customer CRM' }),
      '/transactions': () => pinPage.getByRole('heading', { name: 'Transactions', exact: true }),
      '/daily-ledger': () => pinPage.getByText('Your business book', { exact: true }),
      '/receipt-branding': () => pinPage.getByRole('heading', { name: 'Receipt & Print Branding' }),
    };
    if (expectedPageMarkers[routePath]) {
      await expectedPageMarkers[routePath]().waitFor({ state: 'visible', timeout: 10_000 });
    }
    const mainText = (await pinPage.locator('main.min-w-0.flex-1').innerText().catch(() => '')).trim();
    assert.ok(mainText.length > 20, 'Navigation to ' + label + ' must render a non-empty page');

    if (routePath === '/crm') {
      await pinPage.getByRole('button', { name: 'Add customer' }).click();
      await pinPage.getByRole('button', { name: 'Upload from device' }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Take photo' }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Take photo' }).click();
      await pinPage.getByRole('heading', { name: 'Take customer photo' }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Cancel' }).last().click();
      await pinPage.getByLabel('First name *').fill('Aminata');
      await pinPage.getByLabel('Last name *').fill('SmokeCustomer');
      await pinPage.getByLabel('Date of birth').fill('1990-05-12');
      await pinPage.getByLabel('Marital status (optional)').selectOption({ label: 'Married' });
      const onePixelPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
      await pinPage.locator('input[type="file"]').first().setInputFiles({ name: 'customer-photo.png', mimeType: 'image/png', buffer: onePixelPng });
      await pinPage.getByRole('button', { name: 'Save customer' }).click();
      await pinPage.getByText('Aminata SmokeCustomer', { exact: true }).first().waitFor({ state: 'visible', timeout: 10_000 });
      const crmPrintBefore = await pinPage.evaluate(() => window.__kairaPrintCalls);
      await pinPage.getByRole('button', { name: 'Print / PDF' }).click();
      await pinPage.waitForFunction((before) => window.__kairaPrintCalls > before, crmPrintBefore, { timeout: 10_000 });
      const crmDirectoryPrinted = await pinPage.evaluate(() => window.__lastKairaPrintedDocument);
      assert.equal(crmDirectoryPrinted.id, 'crm-directory-print', 'CRM directory uses the shared branded print layout');
      assert.ok(crmDirectoryPrinted.logoSrc.startsWith('data:image/png;base64,'), 'CRM directory print includes the saved logo');
      assert.ok(crmDirectoryPrinted.logoNaturalWidth > 0, 'CRM directory print waits for the logo to decode');
      await assertPrintDocumentReady(pinPage, 'crm-directory-print');
      const customerPrintBefore = await pinPage.evaluate(() => window.__kairaPrintCalls);
      await pinPage.getByRole('button', { name: 'Print customer card' }).click();
      await pinPage.waitForFunction((before) => window.__kairaPrintCalls > before, customerPrintBefore, { timeout: 10_000 });
      const crmCustomerPrinted = await pinPage.evaluate(() => window.__lastKairaPrintedDocument);
      assert.equal(crmCustomerPrinted.id, 'crm-customer-print', 'CRM customer card uses the shared branded print layout');
      assert.ok(crmCustomerPrinted.logoSrc.startsWith('data:image/png;base64,'), 'CRM customer card print includes the saved logo');
      assert.ok(crmCustomerPrinted.logoNaturalWidth > 0, 'CRM customer card print waits for the logo to decode');
      await assertPrintDocumentReady(pinPage, 'crm-customer-print');
      assert.equal(crmCustomerRequests.filter((item) => item.method === 'POST').length, 1, 'CRM add customer should make one intercepted create request');
      assert.equal(crmCustomerRequests[0].input.profileData.dateOfBirth, '1990-05-12', 'CRM should persist optional date of birth');
      assert.equal(crmCustomerRequests[0].input.profileData.maritalStatus, 'Married', 'CRM should persist optional marital status');
      assert.equal(crmPhotoRequests.length, 1, 'CRM should upload an optional customer photo');
      assert.equal(crmPhotoRequests[0].isImageDataUrl, true, 'CRM customer photo should be submitted as an image data URL');

      await pinPage.getByPlaceholder('Search any saved customer detail…').fill('1990-05-12');
      await pinPage.getByText('Aminata SmokeCustomer', { exact: true }).first().waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Edit', exact: true }).click();
      await pinPage.getByLabel('Marital status (optional)').selectOption({ label: 'Divorced' });
      await pinPage.getByRole('button', { name: 'Save customer' }).click();
      await pinPage.locator('main.min-w-0.flex-1').getByText('Marital status:', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
      assert.equal(crmCustomerRequests.filter((item) => item.method === 'PUT').length, 1, 'CRM edit should make one intercepted update request');
      assert.equal(crmCustomerRequests.find((item) => item.method === 'PUT').input.profileData.maritalStatus, 'Divorced', 'CRM should persist edited optional details');

      await pinPage.getByRole('button', { name: 'Remove photo' }).click();
      await pinPage.getByRole('button', { name: 'Remove photo' }).waitFor({ state: 'detached', timeout: 10_000 });
      assert.equal(crmPhotoDeleteRequests.length, 1, 'CRM photo removal should call the delete endpoint');
      // The activity customer selector is independently search-driven; search for the newly created fixture before selecting it.
      await pinPage.getByPlaceholder('Search name, phone, email or company…').fill('Aminata');
      await pinPage.locator('main.min-w-0.flex-1 select:has(option[value="crm-customer-smoke"])').waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.locator('main.min-w-0.flex-1 select:has(option[value="crm-customer-smoke"])').selectOption('crm-customer-smoke');
      await pinPage.getByPlaceholder('Activity title (e.g. Delivery feedback)').fill('Smoke test feedback');
      await pinPage.getByPlaceholder('What happened? What did the customer say? What should happen next?').fill('Customer confirmed the service was helpful.');
      await pinPage.getByRole('button', { name: 'Save activity' }).click();
      assert.equal(crmInteractionRequests.length, 1, 'CRM activity should be persisted through the activity endpoint');
      assert.equal(crmInteractionRequests[0].title, 'Smoke test feedback', 'CRM activity should include its title');
      const [crmDownload] = await Promise.all([
        pinPage.waitForEvent('download'),
        pinPage.getByRole('button', { name: 'Export CSV' }).click(),
      ]);
      assert.equal(crmDownload.suggestedFilename(), 'kaira-crm-customers.csv', 'CRM should export customer records as CSV');
      console.log('CRM OPTIONAL PROFILE, SEARCH, EDIT, PHOTO, ACTIVITY AND CSV FLOWS VERIFIED:', JSON.stringify({
        creates: crmCustomerRequests.filter((item) => item.method === 'POST').length,
        updates: crmCustomerRequests.filter((item) => item.method === 'PUT').length,
        photoUploads: crmPhotoRequests.length,
        photoRemovals: crmPhotoDeleteRequests.length,
        activities: crmInteractionRequests.length,
        csv: crmDownload.suggestedFilename(),
      }));
    }

    if (routePath === '/investments') {
      await pinPage.getByRole('button', { name: 'Create investment plan', exact: true }).click();
      const investmentCurrency = pinPage.getByLabel('Investment currency');
      await investmentCurrency.waitFor({ state: 'visible', timeout: 10_000 });
      await investmentCurrency.click();
      for (const [code, flagName] of [['GMD', 'Flag of The Gambia'], ['NGN', 'Flag of Nigeria'], ['USD', 'Flag of the United States']]) {
        const currencyOption = pinPage.getByRole('option', { name: new RegExp(code) });
        assert.ok(await currencyOption.count() > 0, `Investment currency should expose the ${code} option`);
        const visibleFlag = currencyOption.getByRole('img', { name: flagName, exact: true });
        assert.equal(await visibleFlag.count(), 1, `Investment currency should render one accessible ${code} SVG flag`);
        assert.ok(await visibleFlag.isVisible(), `Investment currency should visibly display the ${code} flag`);
      }
      await pinPage.keyboard.press('Escape');
      const investmentCurrencyControl = pinPage.locator('div.flex.min-w-0.items-center.gap-2.rounded-md').filter({ has: investmentCurrency });
      const selectedInvestmentFlag = investmentCurrencyControl.locator(':scope > svg[role="img"][aria-label="Flag of The Gambia"]');
      assert.equal(await selectedInvestmentFlag.count(), 1, 'Investment currency control should contain one selected GMD flag');
      assert.ok(await selectedInvestmentFlag.isVisible(), 'Selected GMD flag should remain visible on the investment form');
    }

    if (routePath === '/savings') {
      // Goal currency exists only after switching the Savings form to New goal.
      await pinPage.getByRole('button', { name: 'New goal', exact: true }).click();
      const goalCurrency = pinPage.getByLabel('Savings goal currency');
      assert.equal(await goalCurrency.count(), 1, 'Savings goal currency should be available in goal mode');
      await goalCurrency.click();
      for (const [code, flagName] of [['GMD', 'Flag of The Gambia'], ['NGN', 'Flag of Nigeria'], ['USD', 'Flag of the United States']]) {
        const currencyOption = pinPage.getByRole('option', { name: new RegExp(code) });
        assert.ok(await currencyOption.count() > 0, `Savings goal currency should expose the ${code} option`);
        const visibleFlag = currencyOption.getByRole('img', { name: flagName, exact: true });
        assert.equal(await visibleFlag.count(), 1, `Savings goal currency should render one accessible ${code} SVG flag`);
        assert.ok(await visibleFlag.isVisible(), `Savings goal currency should visibly display the ${code} flag`);
      }
      await pinPage.keyboard.press('Escape');
      const goalCurrencyControl = pinPage.locator('div.flex.min-w-0.items-center.gap-2.rounded-md').filter({ has: goalCurrency });
      const selectedGoalFlag = goalCurrencyControl.locator(':scope > svg[role="img"][aria-label="Flag of The Gambia"]');
      assert.equal(await selectedGoalFlag.count(), 1, 'Savings goal currency control should contain one selected GMD flag');
      assert.ok(await selectedGoalFlag.isVisible(), 'Selected GMD flag should remain visible on the savings goal form');

      // Switch back to Record mode before checking the separate entry currency picker.
      await pinPage.getByRole('button', { name: 'Record', exact: true }).click();
      const entryCurrency = pinPage.getByLabel('Savings entry currency');
      assert.equal(await entryCurrency.count(), 1, 'Savings entry currency should be available in record mode');
      await entryCurrency.click();
      for (const [code, flagName] of [['GMD', 'Flag of The Gambia'], ['NGN', 'Flag of Nigeria'], ['USD', 'Flag of the United States']]) {
        const currencyOption = pinPage.getByRole('option', { name: new RegExp(code) });
        assert.ok(await currencyOption.count() > 0, `Savings entry currency should expose the ${code} option`);
        const visibleFlag = currencyOption.getByRole('img', { name: flagName, exact: true });
        assert.equal(await visibleFlag.count(), 1, `Savings entry currency should render one accessible ${code} SVG flag`);
        assert.ok(await visibleFlag.isVisible(), `Savings entry currency should visibly display the ${code} flag`);
      }
      await pinPage.keyboard.press('Escape');
      const entryCurrencyControl = pinPage.locator('div.flex.min-w-0.items-center.gap-2.rounded-md').filter({ has: entryCurrency });
      const selectedEntryFlag = entryCurrencyControl.locator(':scope > svg[role="img"][aria-label="Flag of The Gambia"]');
      assert.equal(await selectedEntryFlag.count(), 1, 'Savings entry currency control should contain one selected GMD flag');
      assert.ok(await selectedEntryFlag.isVisible(), 'Selected GMD flag should remain visible on the savings entry form');
    }

    if (routePath === '/transactions') {
      await pinPage.getByRole('button', { name: 'New transaction' }).click();
      await pinPage.getByLabel('Transaction currency').waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByLabel('Transaction currency').click();
      for (const [code, flagName] of [['GMD', 'Flag of The Gambia'], ['NGN', 'Flag of Nigeria'], ['USD', 'Flag of the United States'], ['EUR', 'Flag of the European Union'], ['GBP', 'Flag of the United Kingdom']]) {
        // CurrencyPicker renders the flag as an accessible SVG image. Check the option by
        // currency code, then assert the vector flag itself is actually visible.
        const currencyOption = pinPage.getByRole('option', { name: new RegExp(code) });
        assert.ok(await currencyOption.count() > 0, `Transaction currency ${code} option should exist`);
        const visibleFlag = currencyOption.getByRole('img', { name: flagName, exact: true });
        assert.equal(await visibleFlag.count(), 1, `Transaction currency ${code} should render one SVG flag`);
        assert.ok(await visibleFlag.isVisible(), `Transaction currency ${code} should display its flag`);
      }
      await pinPage.keyboard.press('Escape');
      const transactionCurrencyControl = pinPage.locator('div.flex.min-w-0.items-center.gap-2.rounded-md').filter({ has: pinPage.getByLabel('Transaction currency') });
      const selectedTransactionFlag = transactionCurrencyControl.locator(':scope > svg[role="img"][aria-label="Flag of The Gambia"]');
      assert.equal(await selectedTransactionFlag.count(), 1, 'Transaction currency control should contain exactly one direct-child selected SVG flag');
      assert.ok(await selectedTransactionFlag.isVisible(), 'Selected transaction currency flag should remain visible after closing the dropdown');
      await pinPage.getByRole('combobox', { name: 'Transaction type', exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByLabel('Payment method').waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByLabel('Transaction amount').fill('1250000');
      assert.equal(await pinPage.getByLabel('Transaction amount').inputValue(), '1,250,000', 'Transaction amounts should format millions with commas');
      await pinPage.getByRole('button', { name: 'Cancel' }).last().click();
      await pinPage.getByRole('button', { name: 'Details' }).first().click();
      const transactionPrintBefore = await pinPage.evaluate(() => window.__kairaPrintCalls);
      await pinPage.getByRole('button', { name: 'Print receipt / record' }).click();
      await pinPage.waitForFunction((before) => window.__kairaPrintCalls > before, transactionPrintBefore, { timeout: 10_000 });
      const transactionPrinted = await pinPage.evaluate(() => window.__lastKairaPrintedDocument);
      assert.equal(transactionPrinted.id, 'transaction-receipt-print', 'Transaction dialog prints the shared branded receipt document');
      assert.equal(transactionPrinted.companyName, receiptBrandingFixture.companyName, 'Transaction print uses the saved business name');
      assert.ok(transactionPrinted.logoSrc.startsWith('data:image/png;base64,'), 'Transaction print must include the saved logo');
      assert.ok(transactionPrinted.logoNaturalWidth > 0, 'Transaction print waits for the logo to decode before opening the print dialog');
      assert.ok(transactionPrinted.reference.includes('TXN-SMOKE-001'), 'Transaction receipt includes its transaction reference');
      assert.ok(transactionPrinted.footer.includes('Prepared by Kaira Africa'), 'Transaction print carries the Kaira Africa footer');
      const transactionPrintCss = await assertPrintDocumentReady(pinPage, 'transaction-receipt-print');
      assert.equal(transactionPrintCss.companyName, receiptBrandingFixture.companyName, 'Transaction receipt displays the configured brand name in print CSS');
      assert.ok(premiumTransactionFixture.reference === 'TXN-SMOKE-001', 'Transaction receipt uses the intercepted transaction fixture');
      await pinPage.getByRole('button', { name: 'Close' }).first().click();
    }

    if (routePath === '/daily-ledger') {
      const ledgerPrintBefore = await pinPage.evaluate(() => window.__kairaPrintCalls);
      await pinPage.getByRole('button', { name: 'Print / PDF' }).click();
      await pinPage.waitForFunction((before) => window.__kairaPrintCalls > before, ledgerPrintBefore, { timeout: 10_000 });
      const ledgerPrinted = await pinPage.evaluate(() => window.__lastKairaPrintedDocument);
      assert.equal(ledgerPrinted.id, 'daily-ledger-print', 'Daily ledger uses the shared branded document');
      assert.ok(ledgerPrinted.logoSrc.startsWith('data:image/png;base64,'), 'Daily ledger print includes the saved logo');
      assert.ok(ledgerPrinted.logoNaturalWidth > 0, 'Daily ledger print waits for its logo to decode');
      await assertPrintDocumentReady(pinPage, 'daily-ledger-print');
      const printedLedgerRows = await pinPage.locator('#daily-ledger-print tbody tr').count();
      assert.equal(printedLedgerRows, 101, 'Daily ledger print should include all records across pages in the selected date range');

      // Verify the flag stays visible beside the selected ledger currency and all choices are flagged.
      const ledgerCurrency = pinPage.getByLabel('Ledger currency');
      await ledgerCurrency.click();
      for (const [code, flagName] of [['GMD', 'Flag of The Gambia'], ['NGN', 'Flag of Nigeria'], ['USD', 'Flag of the United States']]) {
        const currencyOption = pinPage.getByRole('option', { name: new RegExp(code) });
        assert.ok(await currencyOption.count() > 0, `Ledger selector should expose the ${code} option`);
        const visibleFlag = currencyOption.getByRole('img', { name: flagName, exact: true });
        assert.equal(await visibleFlag.count(), 1, `Ledger selector should render one accessible ${code} SVG flag`);
        assert.ok(await visibleFlag.isVisible(), `Ledger selector should visibly display the ${code} flag`);
      }
      await pinPage.keyboard.press('Escape');
      const ledgerCurrencyControl = pinPage.locator('div.flex.min-w-0.items-center.gap-2.rounded-md').filter({ has: ledgerCurrency });
      const selectedLedgerFlag = ledgerCurrencyControl.locator(':scope > svg[role="img"][aria-label="Flag of The Gambia"]');
      assert.equal(await selectedLedgerFlag.count(), 1, 'Ledger currency control should contain one selected GMD flag');
      assert.ok(await selectedLedgerFlag.isVisible(), 'Selected GMD flag should remain visible on the ledger form');
      // Verify comma-formatted amounts are submitted as their true numeric value.
      await pinPage.getByLabel('Amount in GMD').fill('100000');
      assert.equal(await pinPage.getByLabel('Amount in GMD').inputValue(), '100,000', 'Ledger amount should format thousands with commas while typing');
      await pinPage.getByLabel('Search or enter sales and expense category').fill('Pancakes and local pancakes');
      await pinPage.getByPlaceholder('e.g. Daily shop sales').fill('Daily pancake sales');
      await pinPage.getByRole('button', { name: 'Save daily record' }).click();
      await pinPage.getByRole('status').filter({ hasText: 'Daily record saved to your business ledger.' }).waitFor({ state: 'visible', timeout: 10_000 });
      assert.equal(dailyLedgerCreateRequests.length, 1, 'Saving a daily sale should make exactly one create request');
      assert.equal(dailyLedgerCreateRequests[0].amount, 100000, 'Comma-formatted 100,000 should reach the API as numeric 100000, not 100');
      assert.equal(dailyLedgerCreateRequests[0].category, 'Pancakes and local pancakes', 'Daily ledger should submit the custom-selected market category');
    }

    if (routePath === '/receipt-branding') {
      await pinPage.evaluate(() => {
        window.dispatchEvent(new CustomEvent('kaira:feedback', {
          detail: { variant: 'error', title: 'Smoke unreadable API error', message: '[object Object]' },
        }));
      });
      const globalFeedback = pinPage.getByTestId('kaira-global-feedback');
      await globalFeedback.getByText('Kaira Africa received an unreadable error response. Please try again.').waitFor({ state: 'visible', timeout: 5_000 });
      assert.ok(!(await globalFeedback.innerText()).includes('[object Object]'), 'Global Kaira feedback must never show a raw object serialization');
      await globalFeedback.getByRole('button', { name: 'Dismiss notification' }).click();
      await pinPage.getByLabel('Printed company name').fill('Smoke Receipt Studio');
      await pinPage.getByRole('button', { name: 'Save branding settings' }).click();
      await pinPage.locator('section[role="status"]').filter({ hasText: 'Receipt branding saved' }).waitFor({ state: 'visible', timeout: 10_000 });
      const logoFile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');

      // Remove the seeded print-test logo, force one failed storage response,
      // and ensure the local file preview cannot masquerade as a saved logo.
      await pinPage.getByRole('button', { name: 'Remove logo' }).click();
      await pinPage.locator('section[role="status"]').filter({ hasText: 'Logo removed' }).waitFor({ state: 'visible', timeout: 10_000 });
      failNextReceiptLogoUpload = true;
      await pinPage.locator('input[type="file"]').last().setInputFiles({ name: 'smoke-receipt-logo.png', mimeType: 'image/png', buffer: logoFile });
      const failedUploadCard = pinPage.locator('section[role="alert"]').filter({ hasText: 'Logo upload failed' });
      await failedUploadCard.getByText('Logo upload failed', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
      await failedUploadCard.getByText(/SUPABASE_SERVICE_ROLE_KEY/).waitFor({ state: 'visible', timeout: 10_000 });
      assert.ok(!(await failedUploadCard.innerText()).includes('[object Object]'), 'API error objects must render as readable messages, never [object Object]');
      await pinPage.waitForFunction(() => {
        const printLogo = document.querySelector('#receipt-preview-print img.kaira-print-logo');
        return !printLogo;
      }, null, { timeout: 5_000 });
      assert.equal(receiptBrandingFixture.hasLogo, false, 'Failed logo upload must not mark the logo as saved');

      // The same file should upload successfully when the Storage route returns
      // verified branding metadata and a secure preview URL.
      await pinPage.locator('input[type="file"]').last().setInputFiles({ name: 'smoke-receipt-logo.png', mimeType: 'image/png', buffer: logoFile });
      await pinPage.locator('section[role="status"]').filter({ hasText: 'Logo saved securely' }).waitFor({ state: 'visible', timeout: 10_000 });
      const receiptPrintPrecheck = await pinPage.locator('#receipt-preview-print').evaluate((target) => {
        const logo = target.querySelector('img.kaira-print-logo');
        return {
          brandingReady: target.dataset.brandingReady,
          printHookInstalled: window.print.toString().includes('__kairaPrintCalls'),
          logoSrc: logo?.getAttribute('src') || '',
          logoComplete: logo?.complete ?? false,
          logoNaturalWidth: logo?.naturalWidth ?? 0,
        };
      });
      console.log('RECEIPT SAMPLE PRINT PRECHECK:', JSON.stringify(receiptPrintPrecheck));
      assert.equal(receiptPrintPrecheck.brandingReady, 'true', 'Receipt sample branding must be ready before printing');
      assert.ok(receiptPrintPrecheck.printHookInstalled, 'Print spy must remain installed on the receipt branding route');
      const samplePrintBefore = await pinPage.evaluate(() => window.__kairaPrintCalls);
      await pinPage.getByRole('button', { name: 'Print sample / Save PDF' }).click();
      try {
        await pinPage.waitForFunction((before) => window.__kairaPrintCalls > before, samplePrintBefore, { timeout: 15_000 });
      } catch (error) {
        const printDiagnostic = await pinPage.locator('#receipt-preview-print').evaluate((target) => {
          const logo = target.querySelector('img.kaira-print-logo');
          return {
            brandingReady: target.dataset.brandingReady,
            active: target.classList.contains('kaira-print-active'),
            printCalls: window.__kairaPrintCalls,
            printHookInstalled: window.print.toString().includes('__kairaPrintCalls'),
            logoSrc: logo?.getAttribute('src') || '',
            logoComplete: logo?.complete ?? false,
            logoNaturalWidth: logo?.naturalWidth ?? 0,
          };
        });
        console.log('RECEIPT SAMPLE PRINT DIAGNOSTICS:', JSON.stringify(printDiagnostic));
        throw error;
      }
      const samplePrinted = await pinPage.evaluate(() => window.__lastKairaPrintedDocument);
      assert.equal(samplePrinted.companyName, 'Smoke Receipt Studio', 'Printed sample reflects the current company name, not a stale template');
      assert.ok(samplePrinted.logoSrc.startsWith('data:image/png;base64,'), 'Printed sample reflects the uploaded logo');
      assert.ok(samplePrinted.logoNaturalWidth > 0, 'Printed sample waits for the uploaded logo to decode');
      await assertPrintDocumentReady(pinPage, 'receipt-preview-print');
      const visibleReceiptPreview = pinPage.locator('div.max-w-md').filter({ hasText: 'BUSINESS RECEIPT' }).first();
      assert.ok((await visibleReceiptPreview.innerText()).includes('SAMPLE-0001'), 'On-screen sample shows the reference while the reference option is enabled');
      assert.ok(samplePrinted.reference.includes('SAMPLE-0001'), 'Printed sample includes its reference number');
      assert.ok(samplePrinted.footer.includes('Thank you for your business.'), 'Printed sample includes its configured footer');
      assert.ok(samplePrinted.footer.includes('Prepared by Kaira Africa'), 'Printed sample carries Kaira Africa attribution');

      await pinPage.getByRole('checkbox', { name: /Show receipt or document reference/ }).uncheck();
      await pinPage.getByRole('checkbox', { name: /Show linked customer details on transaction receipts/ }).uncheck();
      assert.ok(!(await visibleReceiptPreview.innerText()).includes('SAMPLE-0001'), 'On-screen sample immediately hides the reference when the option is disabled');
      await pinPage.getByRole('button', { name: 'Save branding settings' }).click();
      await pinPage.locator('section[role="status"]').filter({ hasText: 'Receipt branding saved' }).waitFor({ state: 'visible', timeout: 10_000 });
      const customizedPrintBefore = await pinPage.evaluate(() => window.__kairaPrintCalls);
      await pinPage.getByRole('button', { name: 'Print sample / Save PDF' }).click();
      await pinPage.waitForFunction((before) => window.__kairaPrintCalls > before, customizedPrintBefore, { timeout: 10_000 });
      const customizedPrinted = await pinPage.evaluate(() => window.__lastKairaPrintedDocument);
      assert.ok(!customizedPrinted.reference.includes('SAMPLE-0001'), 'Receipt-reference setting hides the reference from printed output');
      assert.ok(!customizedPrinted.contentText.includes('Sample customer'), 'Customer-details setting applies to printed output');
      await assertPrintDocumentReady(pinPage, 'receipt-preview-print');
      assert.equal(receiptBrandingFixture.showReceiptNumber, false, 'Receipt reference setting is saved');
      assert.equal(receiptBrandingFixture.showCustomerDetails, false, 'Customer-detail setting is saved');
      assert.equal(receiptBrandingFixture.companyName, 'Smoke Receipt Studio', 'Receipt branding form should persist the company name via the intercepted save API');
      assert.equal(receiptBrandingFixture.hasLogo, true, 'Receipt logo should be sent to the authenticated upload endpoint');
    }

    if (routePath === '/profile') {
      await pinPage.getByRole('img', { name: 'Default 3D profile avatar' }).first().waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Upload profile photo' }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Take profile photo' }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Take profile photo' }).click();
      await pinPage.getByRole('heading', { name: 'Take profile photo' }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Cancel' }).last().click();
      await pinPage.getByRole('button', { name: 'Upload profile photo' }).click();
      const onePixelPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
      await pinPage.locator('input[type="file"]').first().setInputFiles({ name: 'profile-avatar.png', mimeType: 'image/png', buffer: onePixelPng });
      await pinPage.getByText('Profile photo updated.').waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByTestId('kaira-global-feedback').getByText('Profile photo saved', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
      const headerAvatar = pinPage.locator('header img[alt="Fatou Jallow profile photo"]').first();
      await headerAvatar.waitFor({ state: 'visible', timeout: 10_000 });
      const headerAvatarWidth = await headerAvatar.evaluate((img) => img.naturalWidth);
      assert.ok(headerAvatarWidth > 0, 'Saved profile photo should render at the top of Kaira Africa in the header');
      assert.equal(profileAvatarRequests.length, 1, 'Profile avatar upload should call the authenticated avatar endpoint');
      assert.ok(profileAvatarRequests[0].bytes > 0, 'Profile avatar should submit non-empty image data');
      await pinPage.getByRole('button', { name: 'Remove photo' }).click();
      await pinPage.getByText('Photo removed. Your default avatar is now shown.').waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByTestId('kaira-global-feedback').getByText('Profile photo removed', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
      assert.equal(profileAvatarDeleteCount, 1, 'Profile avatar removal should call the authenticated delete endpoint');

      // Verify the actual failure card is readable and never shows raw object serialization.
      failNextProfileAvatarUpload = true;
      await pinPage.getByRole('button', { name: 'Upload profile photo' }).click();
      await pinPage.locator('input[type="file"]').first().setInputFiles({ name: 'profile-avatar-failed.png', mimeType: 'image/png', buffer: onePixelPng });
      const profileFailureCard = pinPage.getByTestId('kaira-global-feedback');
      await profileFailureCard.getByText(/Profile photo storage is unavailable/).waitFor({ state: 'visible', timeout: 10_000 });
      const profileFailureText = await profileFailureCard.innerText();
      assert.ok(!profileFailureText.includes('[object Object]'), 'Profile upload failure feedback must contain a human-readable message');
      assert.ok(!profileFailureText.startsWith('{'), 'Profile upload failure feedback must not display a raw JSON object');
      assert.equal(profileAvatarRequests.length, 1, 'Failed profile-photo upload must not be counted as a successful upload');
      console.log('PROFILE AVATAR SUCCESS, HEADER DISPLAY, REMOVAL AND STORAGE ERROR FEEDBACK VERIFIED:', JSON.stringify({ uploads: profileAvatarRequests.length, removals: profileAvatarDeleteCount }));
    }

    if (routePath === '/inventory') {
      await pinPage.getByRole('heading', { name: 'Inventory & stock book' }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Print / Save PDF' }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByText(/SKU means.*Stock Keeping Unit/i).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Go back' }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Add product' }).click();
      await pinPage.getByText(/maximum of 200 KB/i).waitFor({ state: 'visible', timeout: 10_000 });

      await pinPage.getByPlaceholder('e.g. 25 kg bag of rice').fill('Rice 25 kg bag');
      await pinPage.getByPlaceholder('e.g. RICE-25KG').fill('RICE-SMOKE-25KG');
      await pinPage.getByLabel('Search or enter inventory category').fill('Eggs by crate or tray');
      await pinPage.getByLabel('Unit name').selectOption('bag');
      const inventoryNumbers = pinPage.locator('input[type="number"]');
      await inventoryNumbers.nth(0).fill('12');
      await inventoryNumbers.nth(1).fill('3');
      const inventoryCurrency = pinPage.getByLabel('Currency for this item');
      await inventoryCurrency.click();
      for (const [code, flagName] of [['GMD', 'Flag of The Gambia'], ['NGN', 'Flag of Nigeria'], ['USD', 'Flag of the United States']]) {
        const currencyOption = pinPage.getByRole('option', { name: new RegExp(code) });
        assert.ok(await currencyOption.count() > 0, `Inventory currency should expose the ${code} option`);
        const visibleFlag = currencyOption.getByRole('img', { name: flagName, exact: true });
        assert.equal(await visibleFlag.count(), 1, `Inventory currency should render one accessible ${code} SVG flag`);
        assert.ok(await visibleFlag.isVisible(), `Inventory currency should visibly display the ${code} flag`);
      }
      await pinPage.getByRole('option', { name: /NGN/ }).click();
      const inventoryCurrencyControl = pinPage.locator('div.flex.min-w-0.items-center.gap-2.rounded-md').filter({ has: inventoryCurrency });
      const selectedInventoryFlag = inventoryCurrencyControl.locator(':scope > svg[role="img"][aria-label="Flag of Nigeria"]');
      assert.equal(await selectedInventoryFlag.count(), 1, 'Inventory currency control should contain one selected NGN flag');
      assert.ok(await selectedInventoryFlag.isVisible(), 'Selected NGN flag should remain visible in inventory');
      await pinPage.getByLabel('Buying cost per unit').fill('7500000');
      assert.equal(await pinPage.getByLabel('Buying cost per unit').inputValue(), '7,500,000', 'Inventory buying cost should format millions with commas');
      await pinPage.getByLabel('Selling price per unit').fill('10000000');
      assert.equal(await pinPage.getByLabel('Selling price per unit').inputValue(), '10,000,000', 'Inventory selling price should format millions with commas');

      // Small synthetic image: browser compression and API handling are tested,
      // while the intercepted route ensures no real product/photo is created.
      const onePixelPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
      await pinPage.locator('input[type="file"]:not([capture])').setInputFiles({
        name: 'rice-product.png',
        mimeType: 'image/png',
        buffer: onePixelPng,
      });
      await pinPage.getByText(/Photo prepared for upload: rice-product.png/i).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByRole('button', { name: 'Save product' }).click();
      await pinPage.getByRole('status').filter({ hasText: 'Product saved.' }).waitFor({ state: 'visible', timeout: 10_000 });
      assert.equal(inventoryCreateRequests.length, 1, 'Inventory form should make one intercepted product-create request');
      assert.equal(inventoryCreateRequests[0].name, 'Rice 25 kg bag', 'Inventory form should submit the product name');
      assert.equal(inventoryCreateRequests[0].sku, 'RICE-SMOKE-25KG', 'Inventory form should submit the item code');
      assert.equal(inventoryCreateRequests[0].category, 'Eggs by crate or tray', 'Inventory form should submit a searched market-specific category');
      assert.equal(inventoryCreateRequests[0].unit, 'bag', 'Inventory form should submit the selected unit');
      assert.equal(inventoryCreateRequests[0].currency, 'NGN', 'Inventory form should submit the selected currency');
      assert.equal(inventoryCreateRequests[0].unitCost, 7500000, 'Formatted inventory buying cost must reach the API as numeric 7500000');
      assert.equal(inventoryCreateRequests[0].salePrice, 10000000, 'Formatted inventory selling price must reach the API as numeric 10000000');
      assert.equal(inventoryImageRequests.length, 1, 'Optional product photo should upload once after product creation');
       const printedInventoryPhoto = pinPage.locator('.inventory-print-area table img[alt="Rice 25 kg bag"]');
       await printedInventoryPhoto.waitFor({ state: 'visible', timeout: 10_000 });
       assert.ok(await printedInventoryPhoto.evaluate((img) => img.naturalWidth > 0), 'Successfully uploaded product photo should render in the inventory table');
      assert.equal(inventoryImageRequests[0].jpegDataUrl, true, 'Product photo should be converted to JPEG before upload');
      assert.ok(inventoryImageRequests[0].imageBytes > 0 && inventoryImageRequests[0].imageBytes <= 200 * 1024, 'Compressed JPEG upload must be 200 KB or smaller after base64 decoding');
      assert.equal(await pinPage.getByRole('button', { name: 'Print / Save PDF' }).count(), 1, 'Inventory should expose a print/save PDF action');
      await pinPage.getByRole('button', { name: 'Details & movements' }).click();
      await pinPage.getByText('Rice 25 kg bag · Stock details', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByLabel('Movement type').selectOption('purchase');
      await pinPage.getByLabel('Quantity (bag)').fill('1');
      await pinPage.getByRole('button', { name: 'Save stock movement' }).click();
      await pinPage.getByText('Current quantity: 13 bag. Each movement keeps its own date, reason and staff record.', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
      await pinPage.getByText('Purchase movement recorded for Rice 25 kg bag.', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
      assert.equal(inventoryAdjustmentRequests.length, 1, 'Stock movement form should send one intercepted movement request');
      assert.equal(inventoryAdjustmentRequests[0].type, 'purchase', 'Stock receive should use the purchase movement type');
      assert.equal(inventoryAdjustmentRequests[0].quantity, 1, 'Stock receive should add exactly one unit');
      await pinPage.getByText('purchase', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });

      // Confirm the uploaded inventory photo is also shown when that product is selected for a sale.
      await pinPage.locator('a[href="/daily-ledger"]').first().click();
      await pinPage.waitForURL((url) => url.pathname === '/daily-ledger', { timeout: 10_000 });
      await pinPage.getByLabel('Ledger currency').waitFor({ state: 'visible', timeout: 10_000 });
      const saleCurrency = pinPage.getByLabel('Ledger currency');
      await saleCurrency.click();
      await pinPage.getByRole('option', { name: /NGN/ }).click();
      const inventoryProductSelect = pinPage.getByLabel('Inventory product (optional)');
      await inventoryProductSelect.selectOption('product_visual_smoke');
      const salesProductPhoto = pinPage.getByRole('img', { name: 'Rice 25 kg bag' }).last();
      await salesProductPhoto.waitFor({ state: 'visible', timeout: 10_000 });
      assert.ok(await salesProductPhoto.evaluate((img) => img.naturalWidth > 0), 'Selected inventory product photo should render in the daily sales form');
      console.log('INVENTORY STOCK BOOK, CURRENCY, COMPRESSED PHOTO AND MOVEMENT VERIFIED:', JSON.stringify({
        createCount: inventoryCreateRequests.length,
        photoCount: inventoryImageRequests.length,
        jpegDataUrl: inventoryImageRequests[0].jpegDataUrl,
        currency: inventoryCreateRequests[0].currency,
        adjustmentCount: inventoryAdjustmentRequests.length,
      }));
    }
  }

  // Header shortcuts that used to be dead ends now open their respective routes.
  await pinPage.getByRole('button', { name: 'Find customers' }).click();
  await pinPage.waitForURL((url) => url.pathname === '/customers', { timeout: 10_000 });
  await pinPage.getByRole('link', { name: 'Notifications' }).click();
  await pinPage.waitForURL((url) => url.pathname === '/notifications', { timeout: 10_000 });

  // Check the dedicated PIN screen and authenticated dashboard on a 390px phone.
  await pinPage.setViewportSize({ width: 390, height: 844 });
  await pinPage.goto(baseUrl + '/login/pin?mobile-pin-smoke=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await pinPage.getByRole('heading', { name: 'Your business is waiting.', exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
  const pinMobileLayout = await pinPage.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));
  assert.ok(pinMobileLayout.documentWidth <= pinMobileLayout.viewportWidth, 'PIN sign-in must not overflow on mobile: ' + JSON.stringify(pinMobileLayout));

  await pinPage.getByLabel('Six-digit sign-in PIN').fill('482951');
  // The six-digit PIN screen auto-submits when the sixth digit is entered.
  await pinPage.waitForURL((url) => url.pathname === '/dashboard', { timeout: 15_000 });
  await pinPage.locator('nav[aria-label="Primary mobile navigation"]').waitFor({ state: 'visible', timeout: 10_000 });
  const dashboardMobileLayout = await pinPage.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));
  assert.ok(dashboardMobileLayout.documentWidth <= dashboardMobileLayout.viewportWidth, 'Dashboard must not overflow on mobile: ' + JSON.stringify(dashboardMobileLayout));
  await pinPage.locator('nav[aria-label="Primary mobile navigation"] a[href="/daily-ledger"]').click();
  await pinPage.waitForURL((url) => url.pathname === '/daily-ledger', { timeout: 10_000 });
  await pinPage.screenshot({ path: resolve(outputDir, 'dashboard-mobile-screen.png'), fullPage: true });

  // Registration PIN setup is tested with a fake user and fully intercepted API writes.
  await pinPage.setViewportSize({ width: 1440, height: 900 });
  await pinPage.goto(baseUrl + '/login/name?registration-pin-smoke=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await pinPage.getByLabel('Full Name').fill('Awa Jallow');
  await pinPage.getByLabel('Six-digit PIN').fill('482951');
  await pinPage.getByLabel('Confirm PIN').fill('482951');
  await pinPage.locator('form button[type="submit"]').click();
  await pinPage.waitForURL((url) => url.pathname === '/business-onboarding' || url.pathname === '/dashboard', { timeout: 15_000 });
  assert.equal(pinSetRequests.length, 3, 'Registration must save the PIN after SMS-verified profile completion');
  assert.equal(pinSetRequests[2].pin, '482951', 'Registration must send only the PIN value to the protected API endpoint');
  await pinPage.screenshot({ path: resolve(outputDir, 'registration-pin-setup.png'), fullPage: true });
  assert.deepEqual(pinErrors, [], 'PIN/profile/navigation runtime errors: ' + pinErrors.join(' | '));
  console.log('PIN REGISTRATION, PROFILE, NAVIGATION AND MOBILE SMOKE TESTS PASSED:', JSON.stringify({
    pinLoginRequests: pinLoginRequests.length,
    pinSetRequests: pinSetRequests.length,
    navigationTargets: navigationTargets.length,
    mobilePin: pinMobileLayout,
    mobileDashboard: dashboardMobileLayout,
  }));
  // Keep pinContext alive until the final protected-dashboard reload assertion.


  // Explicit regression case for the reported white /profile screen:
  // the current-user API fails, so the page must show a useful recovery state.
  const profileFailureContext = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  await profileFailureContext.addInitScript(() => {
    localStorage.setItem('kaira_last_phone', '+220871234567');
    localStorage.setItem('kaira_onboarding_done', 'true');
  });
  const profileFailurePage = await profileFailureContext.newPage();
  const profileFailureErrors = [];
  profileFailurePage.on('pageerror', (error) => profileFailureErrors.push(error.message));
  await profileFailurePage.route('**/api/**', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': baseUrl,
          'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
          'access-control-allow-headers': 'authorization,content-type',
          'access-control-allow-credentials': 'true',
          vary: 'Origin',
        },
      });
      return;
    }
    if (route.request().method() === 'POST' && new URL(route.request().url()).pathname.endsWith('/api/auth/login-pin')) {
      await route.fulfill({
        status: 200,
        headers: {
          'access-control-allow-origin': baseUrl,
          'access-control-allow-credentials': 'true',
          'content-type': 'application/json; charset=utf-8',
          vary: 'Origin',
        },
        body: JSON.stringify({ token: 'usr_profile_failure_smoke', isNewUser: false, user: visualUser }),
      });
      return;
    }
    await route.fulfill({
      status: 503,
      headers: {
        'access-control-allow-origin': baseUrl,
        'access-control-allow-credentials': 'true',
        'content-type': 'application/json; charset=utf-8',
        vary: 'Origin',
      },
      body: JSON.stringify({ error: 'test_service_unavailable', message: 'The profile test API is deliberately unavailable.' }),
    });
  });
  await profileFailurePage.goto(baseUrl + '/login/pin?profile-error-smoke=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await profileFailurePage.getByLabel('Six-digit sign-in PIN').fill('482951');
  await profileFailurePage.waitForURL((url) => url.pathname === '/dashboard', { timeout: 15_000 });
  await profileFailurePage.locator('a[href="/profile"]').first().click();
  await profileFailurePage.waitForURL((url) => url.pathname === '/profile', { timeout: 10_000 });
  await profileFailurePage.getByRole('heading', { name: "We couldn't load your profile" }).waitFor({ state: 'visible', timeout: 15_000 });
  assert.ok((await profileFailurePage.locator('main').innerText()).includes('Try again'), 'Failed profile loads must show an actionable retry state');
  assert.deepEqual(profileFailureErrors, [], 'Profile API failure must not crash the page: ' + profileFailureErrors.join(' | '));
  await profileFailurePage.screenshot({ path: resolve(outputDir, 'profile-recovery-state.png'), fullPage: true });
  await profileFailureContext.close();
  console.log('PROFILE API FAILURE RECOVERY VERIFIED: no blank page or browser runtime error.');

  // Render the authenticated app shell with all API requests safely intercepted.
  // The fake token is never sent to the production API; requests receive a stub
  // response so this verifies navigation/layout without reading or mutating data.
  const analyticsRequests = [];
  const transactionFixture = {
    transactions: [{
      id: 'visual-test-transaction-1',
      reference: 'KAI-CSV-001',
      amount: 123.45,
      currency: 'GMD',
      type: 'payment',
      status: 'completed',
      customerId: 'visual-test-customer-1',
      customerName: 'Test "CSV", Customer',
      description: 'Visual-only CSV escaping test',
      createdAt: '2026-10-12T12:34:56.000Z',
      completedAt: '2026-10-12T12:34:56.000Z',
    }],
    total: 1,
    page: 1,
    limit: 20,
  };
  await mobilePage.route('**/api/**', async (route) => {
    const requestUrl = new URL(route.request().url());
    const corsHeaders = {
      'access-control-allow-origin': baseUrl,
      'access-control-allow-headers': 'authorization,content-type',
      'access-control-allow-methods': 'GET,POST,PATCH,OPTIONS',
      'access-control-allow-credentials': 'true',
    };
    if (requestUrl.pathname.endsWith('/api/auth/login-pin') && route.request().method() === 'POST') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify({ token: 'usr_mobile_nav_visual_test', isNewUser: false, user: visualUser }),
      });
      return;
    }
    if (requestUrl.pathname.endsWith('/api/analytics/revenue')) {
      analyticsRequests.push(requestUrl.href);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify({
          total: 123.45,
          change: 12.5,
          changePercent: 10,
          data: [{ label: '2026-10-12', value: 123.45, previousValue: 111 }],
          topCustomers: [],
        }),
      });
      return;
    }
    if (requestUrl.pathname.endsWith('/api/transactions')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify(transactionFixture),
      });
      return;
    }
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      headers: corsHeaders,
      body: JSON.stringify({ message: 'Visual smoke test: non-target API responses are intentionally stubbed.' }),
    });
  });
  await mobilePage.addInitScript(() => {
    localStorage.setItem('kaira_last_phone', '+220871234567');
    localStorage.setItem('kaira_onboarding_done', 'true');
  });
  await mobilePage.goto(`${baseUrl}/login/pin?mobile-nav-smoke=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await mobilePage.getByLabel('Six-digit sign-in PIN').fill('482951');
  await mobilePage.waitForURL((url) => url.pathname === '/dashboard', { timeout: 15_000 });
  const bottomNav = mobilePage.locator('div[class*="lg:hidden"] nav').first();
  await bottomNav.waitFor({ state: 'visible', timeout: 15_000 });
  const dailyLedgerLink = bottomNav.getByRole('link', { name: 'Daily Ledger' });
  await dailyLedgerLink.waitFor({ state: 'visible', timeout: 10_000 });
  const installPrompt = mobilePage.getByTestId('kaira-install-prompt');
  if (await installPrompt.isVisible().catch(() => false)) {
    const promptAndNav = await Promise.all([
      installPrompt.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom };
      }),
      bottomNav.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom };
      }),
    ]);
    assert.ok(promptAndNav[0].bottom <= promptAndNav[1].top, `Mobile install prompt must sit above bottom navigation: ${JSON.stringify(promptAndNav)}`);
  }
  const bottomNavMetrics = await bottomNav.evaluate((nav) => ({
    navWidth: Math.round(nav.getBoundingClientRect().width),
    contentWidth: nav.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
    links: Array.from(nav.querySelectorAll('a')).map((link) => ({
      label: link.textContent?.trim(),
      width: Math.round(link.getBoundingClientRect().width),
      right: Math.round(link.getBoundingClientRect().right),
    })),
  }));
  assert.ok(bottomNavMetrics.contentWidth <= bottomNavMetrics.navWidth + 1, `Mobile bottom nav must not overflow its own container: ${JSON.stringify(bottomNavMetrics)}`);
  assert.ok(bottomNavMetrics.links.every((link) => link.right <= bottomNavMetrics.viewportWidth + 1), `Every bottom-nav link must remain within the viewport: ${JSON.stringify(bottomNavMetrics)}`);

  // Verify the dashboard period control changes its selected state and refetches
  // the matching analytics period, using only a deterministic stub response.
  const quarterButton = mobilePage.getByRole('button', { name: 'Quarter', exact: true });
  await quarterButton.waitFor({ state: 'visible', timeout: 10_000 });
  await quarterButton.click();
  await quarterButton.waitFor({ state: 'visible', timeout: 5_000 });
  await quarterButton.evaluate((button) => {
    if (button.getAttribute('aria-pressed') !== 'true') throw new Error('Quarter control did not become selected');
  });
  const revenueDeadline = Date.now() + 5_000;
  while (!analyticsRequests.some((url) => new URL(url).searchParams.get('period') === 'quarter') && Date.now() < revenueDeadline) {
    await sleep(100);
  }
  assert.ok(analyticsRequests.some((url) => new URL(url).searchParams.get('period') === 'quarter'), `Selecting Quarter must request quarter analytics: ${JSON.stringify(analyticsRequests)}`);
  console.log('DASHBOARD PERIOD CONTROL VERIFIED:', JSON.stringify({ selected: 'quarter', requests: analyticsRequests }));

  await dailyLedgerLink.click();
  await mobilePage.waitForURL((url) => url.pathname === '/daily-ledger', { timeout: 10_000 });
  await mobilePage.getByRole('heading', { name: 'Daily Sales & Expense Book' }).waitFor({ state: 'visible', timeout: 10_000 });
  await mobilePage.screenshot({ path: resolve(outputDir, 'daily-ledger-mobile-screen.png'), fullPage: true });
  const ledgerMobileWidth = await mobilePage.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));
  assert.ok(ledgerMobileWidth.documentWidth <= ledgerMobileWidth.viewportWidth, `Mobile daily ledger must not overflow horizontally: ${JSON.stringify(ledgerMobileWidth)}`);
  console.log('MOBILE DAILY LEDGER NAV VERIFIED:', JSON.stringify({ bottomNavMetrics, ledgerMobileWidth }));

  // Verify the CSV download through the visible UI. The one-row fixture includes
  // commas and a quote in the customer name to exercise proper escaping.
  // Keep the authenticated SPA session alive: a full document navigation would
  // intentionally discard this in-memory visual-test token and redirect to PIN.
  // Use the real mobile navigation link to exercise the same route users tap.
  const transactionsLink = bottomNav.getByRole('link', { name: 'Transactions' });
  await transactionsLink.click();
  await mobilePage.waitForURL((url) => url.pathname === '/transactions', { timeout: 10_000 });
  await mobilePage.getByRole('heading', { name: 'Transactions' }).waitFor({ state: 'visible', timeout: 10_000 });
  await mobilePage.getByText('KAI-CSV-001', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
  const exportButton = mobilePage.getByRole('button', { name: 'Export CSV' });
  await exportButton.waitFor({ state: 'visible', timeout: 10_000 });
  assert.equal(await exportButton.isEnabled(), true, 'CSV export should be enabled when transaction rows are available');
  const downloadPromise = mobilePage.waitForEvent('download', { timeout: 10_000 });
  await exportButton.click();
  const csvDownload = await downloadPromise;
  assert.match(csvDownload.suggestedFilename(), /^kaira-transactions-\d{4}-\d{2}-\d{2}\.csv$/, 'CSV download should have a dated filename');
  const csvPath = await csvDownload.path();
  assert.ok(csvPath, 'CSV download should have a readable temporary file');
  const csv = await readFile(csvPath, 'utf8');
  assert.ok(csv.startsWith('\uFEFF"Reference","Type","Status","Customer","Amount","Currency","Payment method","Description","Notes","Receipt attached","Created at","Updated at"'), 'CSV should include its UTF-8 BOM and current quoted transaction column headers');
  assert.ok(csv.includes('KAI-CSV-001'), 'CSV should contain the transaction reference');
  assert.ok(csv.includes('"Test ""CSV"", Customer"'), 'CSV should escape quotes and commas inside customer values');
  assert.ok(csv.includes('123.45'), 'CSV should contain the transaction amount');
  console.log('TRANSACTION CSV EXPORT VERIFIED:', JSON.stringify({ filename: csvDownload.suggestedFilename(), bytes: Buffer.byteLength(csv), referenceIncluded: csv.includes('KAI-CSV-001'), escapedCustomer: csv.includes('"Test ""CSV"", Customer"') }));

  assert.deepEqual(mobileErrors, [], `Authenticated mobile app generated runtime errors: ${mobileErrors.join(' | ')}`);
  await mobileContext.close();

  // Re-establish a fresh authenticated dashboard session after the registration
  // flow above. Registration can correctly finish on /business-onboarding, so
  // assuming a dashboard link exists on that page makes this smoke brittle.
  // The login API remains intercepted by this context; no production account is used.
  await pinPage.goto(baseUrl + '/login/pin?reload-lock-smoke=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await pinPage.getByRole('heading', { name: 'Your business is waiting.', exact: true }).waitFor({ state: 'visible', timeout: 15_000 });
  await pinPage.getByLabel('Six-digit sign-in PIN').fill('482951');
  await pinPage.waitForURL((url) => url.pathname === '/dashboard', { timeout: 15_000 });
  await pinPage.locator('a[href="/profile"]').first().waitFor({ state: 'visible', timeout: 15_000 });
  await pinPage.reload({ waitUntil: 'domcontentloaded' });
  await pinPage.getByRole('heading', { name: 'Your business is waiting.', exact: true }).waitFor({ state: 'visible', timeout: 15_000 });
  assert.equal(new URL(pinPage.url()).pathname, '/login/pin', 'Refreshing a protected dashboard must return to the PIN gate');
  assert.equal(await pinPage.getByLabel('Six-digit sign-in PIN').count(), 1, 'Returning-user refresh must expose the six-digit PIN field');
  console.log('RETURNING-USER RELOAD LOCK VERIFIED: dashboard refresh returned to PIN sign-in.');
  await pinContext.close();

  assert.deepEqual(unhandledApiRequests, [], `Smoke fixture left API requests unhandled: ${JSON.stringify(unhandledApiRequests)}`);
  assert.deepEqual(pageErrors, [], `Browser runtime reported errors: ${pageErrors.join(' | ')}`);
  console.log('LIVE BRANDING SMOKE TEST PASSED: splash logo, splash timing, onboarding logo, desktop login hero, flag, mobile branded banner, and direct-entry splash gate.');
  await context.close();
} finally {
  await browser.close();
}

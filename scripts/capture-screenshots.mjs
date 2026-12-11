/**
 * Captures the README screenshots in docs/screenshots/.
 *
 * Prerequisites (see README "Running locally"):
 *   - Backend running on http://localhost:4000 with seeded data
 *     (npm run seed creates the admin + demo user and 15 events).
 *   - Frontend running (npm run dev, or npm run build + vite preview).
 *   - Playwright installed:  npm i -D playwright-core
 *     plus either `npx playwright install chromium`, or a system
 *     Chromium pointed to by CHROMIUM_PATH.
 *
 * Usage:
 *   node scripts/capture-screenshots.mjs
 *   FRONTEND_URL=http://localhost:5173 node scripts/capture-screenshots.mjs
 *
 * Env (all optional, defaults match the seed):
 *   FRONTEND_URL        http://localhost:5173
 *   ADMIN_EMAIL         admin@eventhub.local
 *   ADMIN_PASSWORD      Admin@12345
 *   DEMO_USER_EMAIL     user@eventhub.local
 *   DEMO_USER_PASSWORD  User@12345
 *   CHROMIUM_PATH       path to a Chromium/Chrome executable
 *                       (omit to use Playwright's bundled Chromium)
 *   SCREENSHOT_LOCAL_PROXY=1
 *                       route every browser request through Node
 *                       instead of the browser's own network stack.
 *                       Only needed when Chromium runs in a sandbox
 *                       that cannot reach localhost (e.g. a
 *                       network-namespaced CI cell); leave unset
 *                       for a normal local run.
 *
 * Note: the flow completes a real booking of 2 tickets for the
 * demo user, so re-running adds another booking each time.
 */
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FRONTEND_URL = (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@eventhub.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin@12345';
const DEMO_USER_EMAIL = process.env.DEMO_USER_EMAIL ?? 'user@eventhub.local';
const DEMO_USER_PASSWORD = process.env.DEMO_USER_PASSWORD ?? 'User@12345';
const CHROMIUM_PATH = process.env.CHROMIUM_PATH;
const LOCAL_PROXY = process.env.SCREENSHOT_LOCAL_PROXY === '1';

/**
 * Sandboxed-Chromium workaround (see SCREENSHOT_LOCAL_PROXY):
 * fulfill each request from Node, which can reach localhost,
 * adding permissive CORS headers so the cross-origin API calls
 * (frontend :5173 -> API :4000) pass in the browser.
 */
async function installLocalProxy(context) {
  await context.route('**/*', async (route) => {
    const request = route.request();
    const corsHeaders = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': '*',
      'access-control-allow-headers': '*',
    };
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }
    try {
      const headers = { ...request.headers() };
      delete headers.host;
      delete headers['content-length'];
      const body = request.postDataBuffer();
      const response = await fetch(request.url(), {
        method: request.method(),
        headers,
        ...(body && body.length > 0 ? { body } : {}),
      });
      const responseHeaders = { ...Object.fromEntries(response.headers), ...corsHeaders };
      delete responseHeaders['content-length'];
      delete responseHeaders['content-encoding'];
      await route.fulfill({
        status: response.status,
        headers: responseHeaders,
        body: Buffer.from(await response.arrayBuffer()),
      });
    } catch {
      await route.abort('connectionrefused').catch(() => {});
    }
  });
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, 'docs', 'screenshots');

async function shot(page, name) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(400); // let fade/pop animations settle
  const file = path.join(outDir, name);
  await page.screenshot({ path: file });
  console.log(`captured ${name}`);
}

async function login(page, email, password) {
  await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' });
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  // Authenticated state = the Log out button; a failed login
  // shows a role=alert instead. (The app may redirect back to
  // the page the previous session logged out from, so go to the
  // dashboard explicitly rather than assuming we land there.)
  const logoutButton = page.getByRole('button', { name: 'Log out' });
  const alert = page.getByRole('alert');
  await logoutButton.or(alert).first().waitFor();
  if (await alert.isVisible().catch(() => false)) {
    throw new Error(`Login failed for ${email}: ${await alert.innerText()}`);
  }
  await page.goto(`${FRONTEND_URL}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Find your next event' }).waitFor();
  await page.getByText(/events? found/).waitFor();
}

async function logout(page) {
  await page.getByRole('button', { name: 'Log out' }).click();
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor();
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    ...(CHROMIUM_PATH ? { executablePath: CHROMIUM_PATH } : {}),
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    if (LOCAL_PROXY) await installLocalProxy(context);
    const page = await context.newPage();

    // 1. Login page
    await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Welcome back' }).waitFor();
    await shot(page, 'login.png');

    // 2. Dashboard as demo user
    await login(page, DEMO_USER_EMAIL, DEMO_USER_PASSWORD);
    await page.getByRole('button', { name: 'Book tickets' }).first().waitFor();
    await shot(page, 'dashboard.png');

    // 3. Category filter: concert
    await page.getByLabel('Category').selectOption('concert');
    await page.waitForTimeout(600); // 300ms debounce + request
    await page.getByText(/events? found/).waitFor();
    await shot(page, 'search.png');

    // 4. Booking modal with quantity 2 (first bookable concert)
    const bookButton = page
      .getByRole('button', { name: 'Book tickets' })
      .and(page.locator(':not([disabled])'))
      .first();
    await bookButton.scrollIntoViewIfNeeded();
    await bookButton.click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    await dialog.getByLabel('Tickets').fill('2');
    await shot(page, 'booking-modal.png');

    // 5. Confirm the booking, then My Bookings
    await dialog.getByRole('button', { name: 'Confirm booking' }).click();
    await dialog.waitFor({ state: 'detached' });
    await page.getByRole('link', { name: 'My Bookings' }).click();
    await page.getByRole('heading', { name: 'My bookings' }).waitFor();
    await page.getByText('Confirmed').first().waitFor();
    await shot(page, 'my-bookings.png');

    // 6. Admin panel
    await logout(page);
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.getByRole('link', { name: 'Admin' }).click();
    await page.getByRole('heading', { name: 'Admin panel' }).waitFor();
    await shot(page, 'admin.png');
    await context.close();

    // 7. Mobile dashboard as demo user
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    if (LOCAL_PROXY) await installLocalProxy(mobile);
    const mobilePage = await mobile.newPage();
    await login(mobilePage, DEMO_USER_EMAIL, DEMO_USER_PASSWORD);
    // Scroll past the stacked filters so an event card is in frame.
    await mobilePage
      .getByRole('button', { name: 'Book tickets' })
      .first()
      .scrollIntoViewIfNeeded();
    await shot(mobilePage, 'mobile.png');
    await mobile.close();
  } finally {
    await browser.close();
  }
  console.log(`Done. Screenshots in ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

const { test, expect } = require('@playwright/test');

// WF-28: mouse steering with pointer lock, and a full-screen toggle.
// The old headless shell refuses pointer lock (WrongDocumentError); the new headless mode of full Chromium allows it.
test.use({ channel: 'chromium' });
async function openGame(page) {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route(/gstatic\.com\/firebasejs|firebaseio\.com|googleapis\.com|run\.app/, (route) => route.abort());
  await page.goto('/index.html?e2e');
  await expect(page.locator('#titleOverlay')).toBeVisible();
  return pageErrors;
}

const probe = (page) => page.evaluate(() => window.__wirefrontProbe());
const pointerLocked = (page) => page.evaluate(() => document.pointerLockElement === document.getElementById('scene'));
const fullScreen = (page) => page.evaluate(() => !!document.fullscreenElement);

async function startPlaying(page) {
  await page.locator('#startBtn').click();
  await expect.poll(async () => (await probe(page)).state).toBe('playing');
}

test('a click during play locks the pointer, and moving the mouse right turns the tank right', async ({ page }) => {
  const pageErrors = await openGame(page);
  await startPlaying(page);
  await page.mouse.click(640, 360);
  await expect.poll(() => pointerLocked(page)).toBe(true);
  const before = (await probe(page)).yaw;
  await page.mouse.move(640 + 200, 360);
  await expect.poll(async () => (await probe(page)).yaw).toBeLessThan(before - 0.2);
  expect(pageErrors).toEqual([]);
});

test('moving the mouse without pointer lock does not turn the tank', async ({ page }) => {
  await openGame(page);
  await startPlaying(page);
  expect(await pointerLocked(page)).toBe(false);
  const before = (await probe(page)).yaw;
  await page.mouse.move(100, 360);
  await page.mouse.move(900, 360, { steps: 10 });
  await page.waitForTimeout(300);
  expect((await probe(page)).yaw).toBe(before);
});

test('the Engage click does not lock the pointer', async ({ page }) => {
  await openGame(page);
  await startPlaying(page);
  await page.waitForTimeout(300);
  expect(await pointerLocked(page)).toBe(false);
});

test('game over releases the pointer, so the initials can be typed', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await openGame(page);
  await startPlaying(page);
  await page.mouse.click(640, 360);
  await expect.poll(() => pointerLocked(page)).toBe(true);
  for (let i = 0; i < 12 && !(await page.locator('#gameOverOverlay').isVisible()); i++) await page.clock.runFor(15000);
  await expect(page.locator('#gameOverOverlay')).toBeVisible();
  await expect.poll(() => pointerLocked(page)).toBe(false);
});

test('F and the full-screen button toggle full screen', async ({ page }) => {
  const pageErrors = await openGame(page);
  await page.keyboard.press('f');
  await expect.poll(() => fullScreen(page)).toBe(true);
  await page.keyboard.press('f');
  await expect.poll(() => fullScreen(page)).toBe(false);
  await page.getByRole('button', { name: 'Full screen' }).click();
  await expect.poll(() => fullScreen(page)).toBe(true);
  expect(pageErrors).toEqual([]);
});

test('F typed into the initials field does not toggle full screen', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    const input = document.getElementById('initials');
    input.closest('.overlay').hidden = false;
    input.focus();
  });
  await page.keyboard.press('f');
  await page.waitForTimeout(300);
  expect(await fullScreen(page)).toBe(false);
});

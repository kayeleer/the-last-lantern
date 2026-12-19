import { expect, test, type Page } from '@playwright/test';

interface DebugApi {
  getStateChecksum(): string | null;
  getRevision(): number | null;
  getPhase(): string | null;
  getMode(): string | null;
}

const getDebug = (page: Page) =>
  page.evaluate(() => {
    const api = (window as unknown as { __LAST_LANTERN_DEBUG__?: DebugApi }).__LAST_LANTERN_DEBUG__;
    return api
      ? {
          checksum: api.getStateChecksum(),
          revision: api.getRevision(),
          phase: api.getPhase(),
          mode: api.getMode(),
        }
      : null;
  });

function attachSafetyMonitors(page: Page) {
  const externalRequests: string[] = [];
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('request', (req) => {
    const url = req.url();
    if (
      url.startsWith('http://127.0.0.1') ||
      url.startsWith('http://localhost') ||
      url.startsWith('data:') ||
      url.startsWith('blob:')
    ) {
      return;
    }
    externalRequests.push(url);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  return {
    assertClean() {
      expect(externalRequests, `External requests detected: ${externalRequests.join(', ')}`).toEqual([]);
      expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
      expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    },
  };
}

async function expectManifestOk(page: Page) {
  const result = await page.evaluate(async () => {
    const manifestRes = await fetch('./manifest.webmanifest');
    const manifest = await manifestRes.json();
    const iconStatuses = await Promise.all(
      ['./icon.svg', './icon-180.png', './icon-192.png', './icon-512.png'].map(async (url) => ({
        url,
        status: (await fetch(url)).status,
      })),
    );
    return { status: manifestRes.status, manifest, iconStatuses };
  });
  expect(result.status).toBe(200);
  expect(result.manifest.name).toBe('THE LAST LANTERN');
  expect(result.manifest.icons?.[0]?.src).toBe('./icon.svg');
  for (const icon of result.iconStatuses) {
    expect(icon.status, `Icon ${icon.url} failed`).toBe(200);
  }
}

async function resolveVisibleCard(page: Page, preferred: 'equip' | 'potion' | 'armed' | 'barehanded' = 'armed') {
  for (let i = 0; i < 4; i++) {
    const card = page.getByTestId(`room-card-${i}`);
    if (!(await card.count()) || !(await card.isVisible())) continue;
    if (await card.isDisabled()) continue;
    await card.click();

    const equip = page.getByTestId('btn-equip');
    const potion = page.getByTestId('btn-potion');
    const armed = page.getByTestId('btn-armed');
    const bare = page.getByTestId('btn-barehanded');

    if (preferred === 'equip' && (await equip.count()) && (await equip.isEnabled())) {
      await equip.click();
      return true;
    }
    if (preferred === 'potion' && (await potion.count()) && (await potion.isEnabled())) {
      await potion.click();
      return true;
    }
    if (preferred === 'armed' && (await armed.count()) && (await armed.isEnabled())) {
      await armed.click();
      break;
    }
    if (preferred === 'barehanded' && (await bare.count()) && (await bare.isEnabled())) {
      await bare.click();
      break;
    }
    if ((await equip.count()) && (await equip.isEnabled())) {
      await equip.click();
      return true;
    }
    if ((await potion.count()) && (await potion.isEnabled())) {
      await potion.click();
      return true;
    }
    if ((await armed.count()) && (await armed.isEnabled())) {
      await armed.click();
      break;
    }
    if ((await bare.count()) && (await bare.isEnabled())) {
      await bare.click();
      break;
    }
  }
  const confirmLethal = page.getByTestId('btn-confirm-lethal');
  if (await confirmLethal.count()) {
    await confirmLethal.click();
  }
  return true;
}

async function resolveCardByText(page: Page, pattern: RegExp, method?: 'armed' | 'barehanded') {
  const card = page.locator('[data-testid^="room-card-"]').filter({ hasText: pattern }).first();
  await expect(card).toBeVisible();
  await card.click();
  if (method) {
    await page.getByTestId(`btn-${method}`).click();
    return;
  }
  const equip = page.getByTestId('btn-equip');
  const potion = page.getByTestId('btn-potion');
  if (await equip.count()) await equip.click();
  else if (await potion.count()) await potion.click();
  else {
    const armed = page.getByTestId('btn-armed');
    if (await armed.isEnabled()) await armed.click();
    else await page.getByTestId('btn-barehanded').click();
  }
  const confirmLethal = page.getByTestId('btn-confirm-lethal');
  if (await confirmLethal.count()) await confirmLethal.click();
}

test('1. Complete scripted 3-room tutorial to victory with zero external requests', async ({ page }) => {
  const monitors = attachSafetyMonitors(page);
  await page.goto('/');
  await page.getByTestId('btn-play-tutorial').click();
  await expect(page.getByTestId('game-table')).toBeVisible();

  // Room 1: ♦7, ♣9, ♠2, ♣8 -> equip ♦7, fight ♣9 armed, fight ♠2 barehanded
  await resolveCardByText(page, /7/);
  // Selecting ♠2 previews cap drop from Any to 2, flagging ♣9 and ♣8 with CAP LOCK.
  const spade2 = page.locator('[data-testid^="room-card-"]').filter({ hasText: /2/ }).first();
  await spade2.click();
  const lockBadges = page.locator('.foresight-pill[data-foresight*="CAP LOCK"]');
  await expect(lockBadges).toHaveCount(2);
  await expect(lockBadges.first()).toHaveText('');
  await resolveCardByText(page, /9/, 'armed');
  // 3rd choice in Room 1: selecting ♠2 flags ♣8 with CAP LOCK →; selecting ♣8 marks ♠2 with → CARRIES.
  await spade2.click();
  await expect(page.locator('.foresight-pill[data-foresight="CAP LOCK →"]')).toHaveCount(1);
  const club8 = page.locator('[data-testid^="room-card-"]').filter({ hasText: /8/ }).first();
  await club8.click();
  await expect(page.locator('.foresight-pill[data-foresight="→ CARRIES"]')).toHaveCount(1);
  await expect(page.locator('.foresight-pill[data-foresight="→ CARRIES"]')).toHaveText('');
  await spade2.click();
  await page.getByTestId('btn-barehanded').click();

  // Room 2: ♣8 carried + ♥5, ♦4, ♠6 -> fight ♣8 armed, drink ♥5, fight ♠6 armed
  await resolveCardByText(page, /8/, 'armed');
  await resolveCardByText(page, /5/);
  await resolveCardByText(page, /6/, 'armed');

  // Room 3: avoid unfavorable room (requires uncommitted room & drawPile >= 1)
  await expect(page.getByTestId('btn-avoid')).toBeEnabled();
  await page.getByTestId('btn-avoid').click();

  // Finish remaining rooms cleanly to victory
  for (let step = 0; step < 30; step++) {
    if (await page.getByTestId('end-screen').count()) break;
    await resolveVisibleCard(page, 'equip');
  }
  await expect(page.getByTestId('end-screen')).toBeVisible();
  monitors.assertClean();
});

test('2. Classic Scoundrel enforces two-step combat safety and <3s same-seed restart', async ({ page }) => {
  const monitors = attachSafetyMonitors(page);
  await page.goto('/');
  await page.getByTestId('btn-play-classic').click();
  await expect(page.getByTestId('game-table')).toBeVisible();

  // Verify clicking a monster NEVER auto-attacks (revision unchanged until action button clicked).
  const revBefore = (await getDebug(page))?.revision;
  let clickedMonster = false;
  for (let i = 0; i < 4; i++) {
    await page.getByTestId(`room-card-${i}`).click();
    if (await page.getByTestId('btn-armed').count()) {
      clickedMonster = true;
      break;
    }
  }
  if (clickedMonster) {
    expect((await getDebug(page))?.revision).toBe(revBefore);
    // Without a weapon equipped, Armed must be disabled and must never substitute Barehanded.
    await expect(page.getByTestId('btn-armed')).toBeDisabled();
  }

  // Play Classic until defeat or victory, handling lethal confirmation cleanly.
  for (let step = 0; step < 80; step++) {
    if (await page.getByTestId('end-screen').count()) break;
    await resolveVisibleCard(page, 'barehanded');
  }
  await expect(page.getByTestId('end-screen')).toBeVisible();
  await expect(page.getByTestId('btn-copy-summary')).toBeVisible();
  await page.getByTestId('btn-copy-summary').click();

  const restartStart = Date.now();
  await page.getByTestId('btn-restart-seed').click();
  await expect(page.getByTestId('game-table')).toBeVisible();
  const elapsed = Date.now() - restartStart;
  expect(elapsed).toBeLessThan(3000);
  expect((await getDebug(page))?.revision).toBe(0);

  await page.getByTestId('btn-title').click();
  await page.getByRole('button', { name: 'Compendium' }).click();
  await page.getByTestId('compendium-tab-runs').click();
  await expect(page.locator('.history-card').first()).toBeVisible();
  await expect(page.getByTestId('btn-replay-history-0')).toBeVisible();
  await page.keyboard.press('Escape');
  monitors.assertClean();
});

async function playFloorOneStep(page: Page) {
  const hpAttr = await page.getByTestId('hp').getAttribute('data-hp');
  const hp = hpAttr !== null ? Number(hpAttr) : 20;

  let bestKind: 'armed' | 'equip' | 'potion' | 'barehanded' | null = null;
  let bestCard = -1;
  let lastClicked = -1;

  for (let i = 0; i < 4; i++) {
    const card = page.getByTestId(`room-card-${i}`);
    if (!(await card.count()) || !(await card.isVisible()) || (await card.isDisabled())) continue;
    await card.click();
    lastClicked = i;

    if ((await page.getByTestId('btn-armed').count()) && (await page.getByTestId('btn-armed').isEnabled())) {
      const txt = (await page.getByTestId('btn-armed').textContent()) ?? '';
      if (!/LETHAL/i.test(txt)) {
        bestKind = 'armed';
        bestCard = i;
        break;
      }
    }
    if (bestKind === null && (await page.getByTestId('btn-equip').count()) && (await page.getByTestId('btn-equip').isEnabled())) {
      bestKind = 'equip';
      bestCard = i;
    }
    if (
      hp < 16 &&
      bestKind !== 'equip' &&
      (await page.getByTestId('btn-potion').count()) &&
      (await page.getByTestId('btn-potion').isEnabled())
    ) {
      bestKind = 'potion';
      bestCard = i;
    }
    if (bestKind === null && (await page.getByTestId('btn-barehanded').count()) && (await page.getByTestId('btn-barehanded').isEnabled())) {
      bestKind = 'barehanded';
      bestCard = i;
    }
    if (bestKind === null && (await page.getByTestId('btn-potion').count()) && (await page.getByTestId('btn-potion').isEnabled())) {
      bestKind = 'potion';
      bestCard = i;
    }
  }

  if (bestCard >= 0 && bestKind) {
    if (lastClicked !== bestCard) {
      await page.getByTestId(`room-card-${bestCard}`).click();
    }
    await page.getByTestId(`btn-${bestKind}`).click();
    const confirmLethal = page.getByTestId('btn-confirm-lethal');
    if (await confirmLethal.count()) {
      await confirmLethal.click();
    }
  }
}

test('3. Descent Floor I -> Merchant -> Floor II survives full page reload with exact checksum', async ({ page }) => {
  test.setTimeout(60000);
  const monitors = attachSafetyMonitors(page);
  await page.goto('/');
  await page.getByTestId('setup-descent').click();
  await page.getByTestId('seed-input').fill('E2E-WIN-1');
  await page.getByTestId('btn-play-descent').click();
  await expect(page.getByTestId('game-table')).toBeVisible();

  let retries = 0;
  for (let step = 0; step < 120; step++) {
    if (await page.getByTestId('merchant-screen').count()) break;
    if (await page.getByTestId('shrine-screen').count()) {
      await page.getByTestId('shrine-leave').click();
      continue;
    }
    if (await page.getByTestId('end-screen').count()) {
      retries++;
      await page.getByRole('button', { name: 'Main Menu' }).click();
      await page.getByTestId('setup-descent').click();
      await page.getByTestId('seed-input').fill(`E2E-WIN-${retries + 1}`);
      await page.getByTestId('btn-play-descent').click();
      continue;
    }
    await playFloorOneStep(page);
  }
  await expect(page.getByTestId('merchant-screen')).toBeVisible();
  await expect(page.getByTestId('floor-payout')).toBeVisible();
  await expect(page.getByTestId('campfire-fortify')).toContainText('Entry guard:');

  const shopBar = page.locator('.shop-bar');
  await expect(shopBar).toContainText(/HP \d+\/20/);
  await expect(shopBar).toContainText(/(Weapon \d+|Unarmed)/);

  const smithSelect = page.getByLabel('Target card');
  const allCount = await smithSelect.locator('option').count();
  await page.getByTestId('smith-filter-weapon').click();
  const weaponCount = await smithSelect.locator('option').count();
  expect(weaponCount).toBeGreaterThan(0);
  expect(weaponCount).toBeLessThan(allCount);
  await page.getByTestId('smith-filter-potion').click();
  expect(await smithSelect.locator('option').count()).toBeGreaterThan(0);
  await page.getByTestId('smith-filter-monster').click();
  expect(await smithSelect.locator('option').count()).toBeGreaterThan(0);
  await page.getByTestId('smith-filter-all').click();
  expect(await smithSelect.locator('option').count()).toBe(allCount);

  const smithChips = page.locator('.smith-chips button');
  expect(await smithChips.count()).toBe(allCount);
  if (allCount > 1) {
    const beforeVal = await smithSelect.inputValue();
    await smithChips.nth(1).click();
    const afterVal = await smithSelect.inputValue();
    expect(afterVal).not.toBe(beforeVal);
  }

  // Buy first affordable relic if available, then choose Fortify campfire and descend.
  const buyRelicBtn = page.getByRole('button', { name: /buy/i }).first();
  if ((await buyRelicBtn.count()) && (await buyRelicBtn.isEnabled())) {
    await buyRelicBtn.click();
  }
  await page.getByTestId('campfire-fortify').click();
  await page.getByTestId('btn-descend').click();
  await expect(page.getByTestId('game-table')).toBeVisible();

  const beforeReload = await getDebug(page);
  expect(beforeReload?.phase).toBe('playing');
  expect(beforeReload?.checksum).toBeTruthy();

  await page.reload();
  await expect(page.getByTestId('btn-resume')).toBeVisible();
  await page.getByTestId('btn-resume').click();
  await expect(page.getByTestId('game-table')).toBeVisible();

  const afterReload = await getDebug(page);
  expect(afterReload?.checksum).toBe(beforeReload?.checksum);
  expect(afterReload?.revision).toBe(beforeReload?.revision);
  monitors.assertClean();
});

test('4. Live switching across all 4 themes mid-combat preserves committedState checksum', async ({ page }) => {
  const monitors = attachSafetyMonitors(page);
  await page.goto('/');
  await page.getByTestId('quick-theme-neon').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon');
  await page.getByTestId('quick-theme-crypt').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'crypt');
  await page.getByTestId('btn-play-classic').click();
  await expect(page.getByTestId('game-table')).toBeVisible();
  await expectManifestOk(page);

  await page.getByTestId('room-card-0').click();
  const initial = await getDebug(page);
  expect(initial?.checksum).toBeTruthy();

  await page.getByTestId('btn-theme-drawer').click();
  for (const theme of ['neon', 'grid', 'velvet', 'crypt'] as const) {
    await page.getByTestId(`theme-option-${theme}`).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const current = await getDebug(page);
    expect(current?.checksum).toBe(initial?.checksum);
  }
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('overlay-theme')).toHaveCount(0);
  monitors.assertClean();
});

test('5. Keyboard-only flow selects cards, toggles overlays, restores Escape, and avoids room', async ({ page }) => {
  const monitors = attachSafetyMonitors(page);
  await page.goto('/');
  await page.getByTestId('btn-play-classic').click();
  await expect(page.getByTestId('game-table')).toBeVisible();

  await page.keyboard.press('1');
  await expect(page.getByTestId('room-card-0')).toHaveAttribute('aria-pressed', 'true');

  await page.keyboard.press('d');
  await expect(page.getByTestId('overlay-tracker')).toBeVisible();
  await expect(page.getByTestId('overlay-tracker')).toContainText('Recent actions');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('overlay-tracker')).toHaveCount(0);

  await page.keyboard.press('?');
  await expect(page.getByTestId('overlay-rulebook')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('overlay-rulebook')).toHaveCount(0);

  await page.getByTestId('btn-settings').click();
  await expect(page.getByTestId('btn-test-sound')).toBeVisible();
  await page.getByTestId('btn-test-sound').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('overlay-settings')).toHaveCount(0);

  const revBefore = (await getDebug(page))?.revision ?? 0;
  await page.keyboard.press('f');
  expect((await getDebug(page))?.revision).toBe(revBefore + 1);
  monitors.assertClean();
});

test('6. Corrupted primary localStorage checkpoint recovers cleanly from backup', async ({ page }) => {
  const monitors = attachSafetyMonitors(page);
  await page.goto('/');
  await page.getByTestId('btn-play-classic').click();
  await expect(page.getByTestId('game-table')).toBeVisible();

  // Perform 2 committed actions so primary (rev 2) and backup (rev 1) both exist.
  await resolveVisibleCard(page, 'equip');
  await resolveVisibleCard(page, 'armed');
  const revAfterTwo = (await getDebug(page))?.revision ?? 0;
  expect(revAfterTwo).toBeGreaterThanOrEqual(2);

  await page.evaluate(() => {
    window.localStorage.setItem('last-lantern:active-run:v1', '{broken-json');
  });
  await page.reload();
  await expect(page.getByTestId('recovery-banner')).toBeVisible();
  await expect(page.getByTestId('btn-resume')).toBeVisible();
  await page.getByTestId('btn-resume').click();
  await expect(page.getByTestId('game-table')).toBeVisible();
  expect((await getDebug(page))?.revision).toBe(revAfterTwo - 1);
  monitors.assertClean();
});

test('7. Daily Classic reserves attempt so second start downgrades to unranked Classic', async ({ page }) => {
  const monitors = attachSafetyMonitors(page);
  await page.goto('/');
  await page.getByTestId('btn-play-daily').click();
  await expect(page.getByTestId('game-table')).toBeVisible();
  expect((await getDebug(page))?.mode).toBe('daily-classic');

  await page.getByTestId('btn-title').click();
  await page.getByTestId('btn-play-daily').click();
  const replaceConfirm = page.getByRole('button', { name: 'Start new run' });
  if (await replaceConfirm.count()) {
    await replaceConfirm.click();
  }
  await expect(page.getByTestId('game-table')).toBeVisible();
  expect((await getDebug(page))?.mode).toBe('classic');
  monitors.assertClean();
});

test('7b. Daily Descent reserves ranked attempt and downgrades second start to unranked Descent', async ({ page }) => {
  const monitors = attachSafetyMonitors(page);
  await page.goto('/');
  await page.getByTestId('btn-play-daily-descent').click();
  await expect(page.getByTestId('game-table')).toBeVisible();
  expect((await getDebug(page))?.mode).toBe('daily-descent');

  await page.getByTestId('btn-title').click();
  await page.getByTestId('btn-play-daily-descent').click();
  const replaceConfirm = page.getByRole('button', { name: 'Start new run' });
  if (await replaceConfirm.count()) await replaceConfirm.click();
  await expect(page.getByTestId('game-table')).toBeVisible();
  expect((await getDebug(page))?.mode).toBe('descent');
  monitors.assertClean();
});

test('7c. Challenge Runs enforce Glass Lantern 12 max HP and Iron Vow Avoid lock on 360x800 phone', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  const monitors = attachSafetyMonitors(page);
  await page.goto('/');
  await page.getByTestId('setup-challenge').click();
  await page.getByTestId('challenge-glass-lantern').click();
  await page.getByTestId('btn-play-challenge').click();
  await expect(page.getByTestId('game-table')).toBeVisible();
  await expect(page.getByTestId('hp')).toContainText('/ 12');

  const overflow = await page.evaluate(() => ({
    scrollH: document.documentElement.scrollHeight,
    clientH: document.documentElement.clientHeight,
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollH).toBeLessThanOrEqual(overflow.clientH + 1);
  expect(overflow.scrollW).toBeLessThanOrEqual(overflow.clientW + 1);

  await page.getByTestId('btn-title').click();
  await page.getByTestId('setup-challenge').click();
  await page.getByTestId('challenge-iron-vow').click();
  await page.getByTestId('btn-play-challenge').click();
  const replaceConfirm = page.getByRole('button', { name: 'Start new run' });
  if (await replaceConfirm.count()) await replaceConfirm.click();
  await expect(page.getByTestId('game-table')).toBeVisible();
  await expect(page.getByTestId('btn-avoid')).toBeDisabled();
  await expect(page.getByTestId('btn-avoid')).toContainText('Blocked by Iron Vow');
  monitors.assertClean();
  await context.close();
});

test('7d. Shared Challenge URL, Loaded Die, Compendium Records tab, and offline sw.js', async ({ page }) => {
  const monitors = attachSafetyMonitors(page);
  await page.goto('/?mode=descent&seed=RACE-2026&class=gambler&stake=torchlight');
  await expect(page.getByTestId('shared-challenge-banner')).toBeVisible();
  await expect(page.getByTestId('shared-challenge-banner')).toContainText('RACE-2026');

  const swStatus = await page.evaluate(async () => (await fetch('./sw.js')).status);
  expect(swStatus).toBe(200);

  await page.getByTestId('btn-play-shared').click();
  await expect(page.getByTestId('game-table')).toBeVisible();
  await expect(page.getByTestId('btn-loaded-die')).toBeVisible();
  await page.getByTestId('btn-loaded-die').click();
  await expect(page.getByTestId('btn-loaded-die')).toBeDisabled();

  await page.getByTestId('btn-title').click();
  await page.getByRole('button', { name: 'Compendium' }).click();
  await page.getByTestId('compendium-tab-records').click();
  await expect(page.getByTestId('records-panel')).toBeVisible();
  await expect(page.getByTestId('records-panel')).toContainText('Hexblade');
  await expect(page.getByTestId('records-panel')).toContainText('Gambler');
  await page.keyboard.press('Escape');
  monitors.assertClean();
});

const viewports = [
  { name: 'desktop-720p', width: 1280, height: 720, reducedMotion: 'no-preference' as const },
  { name: 'desktop-1080p', width: 1920, height: 1080, reducedMotion: 'no-preference' as const },
  { name: 'tablet-portrait', width: 768, height: 1024, reducedMotion: 'no-preference' as const },
  { name: 'phone-390x844', width: 390, height: 844, reducedMotion: 'no-preference' as const },
  { name: 'phone-360x800', width: 360, height: 800, reducedMotion: 'no-preference' as const },
  { name: 'phone-landscape', width: 844, height: 390, reducedMotion: 'no-preference' as const },
  { name: 'desktop-reduced-motion', width: 1280, height: 720, reducedMotion: 'reduce' as const },
];

for (const vp of viewports) {
  test(`8. Zero-scroll responsive layout & >=48px touch targets at ${vp.name}`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      reducedMotion: vp.reducedMotion,
    });
    const page = await context.newPage();
    const monitors = attachSafetyMonitors(page);
    await page.goto('/');
    await page.getByTestId('btn-play-classic').click();
    await expect(page.getByTestId('game-table')).toBeVisible();

    if (vp.reducedMotion === 'reduce') {
      await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');
    }

    const overflow = await page.evaluate(() => ({
      scrollH: document.documentElement.scrollHeight,
      clientH: document.documentElement.clientHeight,
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollH).toBeLessThanOrEqual(overflow.clientH + 1);
    expect(overflow.scrollW).toBeLessThanOrEqual(overflow.clientW + 1);

    for (let i = 0; i < 4; i++) {
      await expect(page.getByTestId(`room-card-${i}`)).toBeInViewport();
    }

    await page.getByTestId('room-card-0').click();
    const buttonHeights = await page.locator('.action-tray button').evaluateAll((els) =>
      els
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        })
        .map((el) => el.getBoundingClientRect().height),
    );
    expect(buttonHeights.length).toBeGreaterThan(0);
    for (const h of buttonHeights) {
      expect(h).toBeGreaterThanOrEqual(47.5);
    }

    if (vp.name === 'phone-390x844' || vp.name === 'phone-360x800') {
      const pills = page.locator('.tactical-pill');
      expect(await pills.count()).toBe(4);
      const pillTexts = await pills.evaluateAll((els) =>
        els.map((el) => ({ attr: el.getAttribute('data-pill') ?? '', text: el.textContent ?? '' })),
      );
      for (const pill of pillTexts) {
        expect(pill.attr.length).toBeGreaterThan(0);
        expect(pill.text).toBe('');
      }
      await resolveVisibleCard(page, 'equip');
      const postOverflow = await page.evaluate(() => ({
        scrollH: document.documentElement.scrollHeight,
        clientH: document.documentElement.clientHeight,
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
      }));
      expect(postOverflow.scrollH).toBeLessThanOrEqual(postOverflow.clientH + 1);
      expect(postOverflow.scrollW).toBeLessThanOrEqual(postOverflow.clientW + 1);
    }

    if (vp.name === 'phone-360x800' || vp.name === 'phone-landscape') {
      await page.getByTestId('btn-title').click();
      await page.getByTestId('btn-play-descent').click();
      const replaceBtn = page.getByRole('button', { name: 'Start new run' });
      if (await replaceBtn.count()) await replaceBtn.click();
      await expect(page.getByTestId('game-table')).toBeVisible();
      const descentCheck = await page.evaluate(() => {
        const beltOverflow = [...document.querySelectorAll<HTMLElement>('.belt .btn')].some(
          (el) => el.scrollWidth > el.clientWidth + 1,
        );
        return {
          beltCount: document.querySelectorAll('.belt .btn').length,
          floorPips: document.querySelectorAll('.floor-pip').length,
          beltOverflow,
          scrollH: document.documentElement.scrollHeight,
          clientH: document.documentElement.clientHeight,
          scrollW: document.documentElement.scrollWidth,
          clientW: document.documentElement.clientWidth,
        };
      });
      expect(descentCheck.beltCount).toBe(2);
      expect(descentCheck.floorPips).toBe(5);
      expect(descentCheck.beltOverflow).toBe(false);
      expect(descentCheck.scrollH).toBeLessThanOrEqual(descentCheck.clientH + 1);
      expect(descentCheck.scrollW).toBeLessThanOrEqual(descentCheck.clientW + 1);
    }

    monitors.assertClean();
    await context.close();
  });
}

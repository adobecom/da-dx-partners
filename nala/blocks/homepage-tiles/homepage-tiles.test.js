import { test, expect } from '@playwright/test';
import HomepageTilesPage from './homepage-tiles.page.js';
import homepageTilesSpec from './homepage-tiles.spec.js';
import SignInPage from '../signin/signin.page.js';

const { features } = homepageTilesSpec;

test.describe('Homepage Tiles', () => {
  let tilesPage;
  let signInPage;

  test.beforeEach(async ({ page }) => {
    tilesPage = new HomepageTilesPage(page);
    signInPage = new SignInPage(page);
  });

  // @homepage-tiles-logged-in-vs-logged-out
  test(`${features[0].name},${features[0].tags}`, async ({ page }) => {
    const { data, path } = features[0];
    const { firstTile } = data;

    await test.step('Open journey cards page as logged-out user', async () => {
      await tilesPage.open(path);
    });

    await test.step('Verify journey tiles are not visible when logged out', async () => {
      await expect(tilesPage.tiles).toHaveCount(0);
    });

    await test.step('Sign in as platinum admin', async () => {
      await signInPage.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await signInPage.signInButton.click();
      await signInPage.signIn(page, data.partnerLevel);
      await signInPage.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    });

    await test.step('Verify To do and Completed tabs are visible', async () => {
      await expect(tilesPage.getTab(data.todoTab)).toBeVisible({ timeout: 30000 });
      await expect(tilesPage.getTab(data.completedTab)).toBeVisible();
    });

    await test.step(`Verify To do shows ${data.todoTilesCount} tiles in a ${data.desktopColumns}-column grid`, async () => {
      await expect(tilesPage.activeTiles).toHaveCount(data.todoTilesCount, { timeout: 30000 });
      expect(await tilesPage.getColumnCount(tilesPage.activeTiles)).toBe(data.desktopColumns);
    });

    await test.step('Verify first uncompleted tile content', async () => {
      await expect(tilesPage.recommendedTile).toBeVisible();
      await expect(tilesPage.tileLabel).toHaveText(new RegExp(firstTile.label, 'i'));
      await expect(tilesPage.tileTitle).toHaveText(firstTile.title);
      await expect(tilesPage.tileDescription).toHaveText(firstTile.description);
    });

    const cta = tilesPage.getTileCta(tilesPage.recommendedTile, firstTile.ctaUrl);

    await test.step('Verify Open CTA link', async () => {
      await expect(cta).toBeVisible();
      await expect(cta).toHaveText(firstTile.ctaText);
      await expect(cta).toHaveAttribute('href', new RegExp(`^${firstTile.ctaUrl}`));
    });

    await test.step('Click Open and verify URL in new tab', async () => {
      const newTab = await tilesPage.clickCtaInNewTab(cta);
      await expect(newTab).toHaveURL(new RegExp(`^${firstTile.ctaUrl}`), { timeout: 30000 });
      await newTab.close();
    });
  });

  // @homepage-tiles-completion-and-undo
  test(`${features[1].name},${features[1].tags}`, async ({ page }) => {
    const { data, path } = features[1];
    const tile = tilesPage.getTileByTitle(data.tileTitle);
    const toggle = tilesPage.getTileToggle(tile);

    await test.step('Open journey cards page', async () => {
      await tilesPage.open(path);
    });

    await test.step('Sign in as platinum admin', async () => {
      await signInPage.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await signInPage.signInButton.click();
      await signInPage.signIn(page, data.partnerLevel);
      await signInPage.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    });

    await test.step('Verify journey board shows 0 completed cards', async () => {
      await expect(tilesPage.journeyBoard).toHaveAttribute('daa-ll', data.boardAnalyticsNotCompleted, { timeout: 30000 });
      await expect(toggle).toHaveText(data.markCompleteText);
    });

    await test.step('Click Mark complete and verify action changes to Undo', async () => {
      await toggle.click();
      await expect(toggle).toHaveText(data.undoText, { timeout: 10000 });
    });

    await test.step('Verify journey board shows 1 completed card', async () => {
      await expect(tilesPage.journeyBoard).toHaveAttribute('daa-ll', data.boardAnalyticsCompleted, { timeout: 10000 });
    });

    await test.step('Click Undo and verify board returns to 0 completed cards', async () => {
      await toggle.click();
      await expect(tilesPage.journeyBoard).toHaveAttribute('daa-ll', data.boardAnalyticsNotCompleted, { timeout: 10000 });
    });

    await test.step('Verify action changes back to Mark complete', async () => {
      await expect(toggle).toHaveText(data.markCompleteText, { timeout: 10000 });
    });
  });
});

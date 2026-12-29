import { test, expect } from '@playwright/test';
import EventsPage from './events.page.js';
import eventsSpec from './events.spec.js';
import SignInPage from '../signin/signin.page.js';

let eventsPage;
let signInPage;
const { features } = eventsSpec;
const goldAndPlatinumAccess = features.slice(2, 4);

test.describe('Validate events block', () => {
  test.beforeEach(async ({ page }) => {
    eventsPage = new EventsPage(page);
    signInPage = new SignInPage(page);
  });
  // @events-public-page-load-validation
  test(`${features[0].name},${features[0].tags}`, async ({ page }) => {
    const { data } = features[0];
    await test.step('Go to events page', async () => {
      await page.goto(`${features[0].path}`);
      await page.waitForLoadState('domcontentloaded');
    });

    await test.step('Verify public card title', async () => {
      await eventsPage.verifyPublicCardTitle(data.publicCardTitle);
      const results = await eventsPage.getResultsNumber();
      await expect(results).toBeGreaterThanOrEqual(1);
      await eventsPage.filterRegion.click();
      await eventsPage.japanRegion.click();
      const resultsAfterFilter = await eventsPage.getResultsNumber();
      await expect(resultsAfterFilter).toBeLessThan(results);
    });
  });
  // @events-protected-page-load-validation
  test(`${features[1].name},${features[1].tags}`, async ({ page }) => {
    const { data } = features[1];
    await test.step('Go to events page', async () => {
      await page.goto(`${features[1].path}`);
      await page.waitForLoadState('domcontentloaded');
      await signInPage.signInButton.click();
      await signInPage.signIn(page, `${data.partnerLevel}`);
      await signInPage.profileIconButton.waitFor({ state: 'visible', timeout: 10000 });
    });
    await test.step('Verify filters', async () => {
      const results = await eventsPage.getResultsNumber();
      await eventsPage.filterRegion.click();
      await eventsPage.getFirstFilterCheckbox().click();
      const resultsAfterRegion = await eventsPage.getResultsNumber();
      await expect(resultsAfterRegion).toBeLessThan(results);

      await eventsPage.sessionFormatFilter.click();
      await eventsPage.onlineFormat.click();
      const resultsAfterSessionFormattFilter = await eventsPage.getResultsNumber();
      await expect(resultsAfterRegion).toBeLessThanOrEqual(resultsAfterSessionFormattFilter);
    });
  });
  // @events-access-platinum-event and @events-access-gold-event
  goldAndPlatinumAccess.forEach((feature) => {
    test(`${feature.name},${feature.tags}`, async ({ page }) => {
      const { data } = feature;
      await test.step('Go to events page', async () => {
        await page.goto(`${feature.path}`);
        await page.waitForLoadState('domcontentloaded');
        await signInPage.signInButton.click();
        await signInPage.signIn(page, `${data.partnerLevel}`);
        await signInPage.profileIconButton.waitFor({ state: 'visible', timeout: 10000 });
      });
      await test.step('Search and verify visible event card', async () => {
        await eventsPage.searchField.fill(data.visibleCardTitle);
        await eventsPage.searchField.press('Enter');
        await eventsPage.verifyPublicCardTitle(data.visibleCardTitle);
      });

      await test.step('Search and verify restricted event card is not visible', async () => {
        await eventsPage.searchField.fill(data.notVisibleCardTitle);
        await eventsPage.searchField.press('Enter');
        await eventsPage.verifyCardNotVisible(data.notVisibleCardTitle);
      });
    });
  });
  // @events-sessions-test-on-public-page
  test(`${features[4].name},${features[4].tags}`, async ({ page }) => {
    const { data } = features[4];
    await test.step('Go to events page', async () => {
      await page.goto(`${features[4].path}`);
      await page.waitForLoadState('domcontentloaded');
      await eventsPage.partnerCradCollection.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Verify sessions', async () => {
      await eventsPage.searchField.fill(data.keyword);
      await eventsPage.searchField.press('Enter');
      await eventsPage.verifyPublicCardTitle(data.sessionOne);
      await eventsPage.verifyCardDateDaysFromToday(data.sessionOne, data.sessionOneDaysFromToday);
      await eventsPage.verifyPublicCardTitle(data.sessionTwo);
      await eventsPage.verifyCardDateDaysFromToday(data.sessionTwo, data.sessionTwoDaysFromToday);
    });
  });
});

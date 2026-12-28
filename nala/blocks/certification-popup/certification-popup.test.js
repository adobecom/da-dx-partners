import { test, expect } from '@playwright/test';
import CertificationPopupPage from './certification-popup.page.js';
import certificationPopupSpec from './certification-popup.spec.js';
import SignInPage from '../signin/signin.page.js';

const { features } = certificationPopupSpec;

test.describe('Certification Popup', () => {
  let popupPage;
  let signInPage;

  test.beforeEach(async ({ page }) => {
    popupPage = new CertificationPopupPage(page);
    signInPage = new SignInPage(page);
  });

  // @certification-popup-expiration-181-days
  test(`${features[0].name},${features[0].tags}`, async ({ page }) => {
    const { data, path } = features[0];

    await test.step('Sign in as certification popup user', async () => {
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      await signInPage.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await signInPage.signInButton.click();
      await signInPage.signIn(page, data.partnerLevel);
      await signInPage.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    });

    await test.step('Verify certification popup is visible after sign in', async () => {
      await expect(popupPage.popup).toBeVisible({ timeout: 30000 });
    });

    await test.step(`Override credentials with certification expiring in ${data.expirationInDays} days`, async () => {
      await popupPage.overrideCredentials(data.expirationInDays);
    });

    await test.step('Reload and verify popup does not appear', async () => {
      await popupPage.reloadAndWaitForCredentials();
      await expect(popupPage.popup).toBeHidden({ timeout: 10000 });
    });
  });

  // @certification-popup-expiration-180-days
  test(`${features[1].name},${features[1].tags}`, async ({ page }) => {
    const { data, path } = features[1];

    await test.step('Sign in as certification popup user', async () => {
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      await signInPage.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await signInPage.signInButton.click();
      await signInPage.signIn(page, data.partnerLevel);
      await signInPage.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    });

    await test.step(`Override credentials with certification expiring in ${data.expirationInDays} days`, async () => {
      await popupPage.overrideCredentials(data.expirationInDays);
    });

    await test.step('Reload and verify popup appears', async () => {
      await popupPage.reloadAndWaitForCredentials();
      await expect(popupPage.popup).toBeVisible({ timeout: 30000 });
    });

    await test.step('Verify Renew today CTA link', async () => {
      const renewCta = popupPage.getRenewCta(data.renewUrl);
      await expect(renewCta).toBeVisible({ timeout: 10000 });
      await expect(renewCta).toHaveAttribute('href', new RegExp(`^${data.renewUrl}`));
    });

    await test.step('Close the popup', async () => {
      await popupPage.closePopup();
    });

    await test.step('Reload and verify popup does not appear', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(popupPage.popup).toBeHidden({ timeout: 10000 });
    });
  });

  // @certification-popup-expiration-1-day
  test(`${features[2].name},${features[2].tags}`, async ({ page }) => {
    const { data, path } = features[2];

    await test.step('Sign in as certification popup user', async () => {
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      await signInPage.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await signInPage.signInButton.click();
      await signInPage.signIn(page, data.partnerLevel);
      await signInPage.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    });

    await test.step(`Override credentials with certification expiring in ${data.expirationInDays} day`, async () => {
      await popupPage.overrideCredentials(data.expirationInDays);
    });

    await test.step('Reload and verify popup appears', async () => {
      await popupPage.reloadAndWaitForCredentials();
      await expect(popupPage.popup).toBeVisible({ timeout: 30000 });
    });

    await test.step('Verify Renew today CTA link', async () => {
      const renewCta = popupPage.getRenewCta(data.renewUrl);
      await expect(renewCta).toBeVisible({ timeout: 10000 });
      await expect(renewCta).toHaveAttribute('href', new RegExp(`^${data.renewUrl}`));
    });

    await test.step('Close the popup', async () => {
      await popupPage.closePopup();
    });

    await test.step('Reload and verify popup is not shown again', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(popupPage.popup).toBeHidden({ timeout: 10000 });
    });
  });
});

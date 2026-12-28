import { test, expect } from '@playwright/test';
import MiloPopupPage from './milo-popup.page.js';
import miloPopupSpec from './milo-popup.spec.js';

const { features } = miloPopupSpec;

test.describe('Milo Popup', () => {
  test.describe.configure({ timeout: 120000 });

  let popupPage;

  test.beforeEach(async ({ page }) => {
    popupPage = new MiloPopupPage(page);
  });

  const openAndSignIn = ({ path, data }) => test.step('Open page, sign in and verify popup', async () => {
    await popupPage.open(path);
    await popupPage.signIn(data.partnerLevel);
    await expect(popupPage.popup).toBeVisible({ timeout: 30000 });
  });

  const verifyCta = ({ ctaUrl, ctaText }) => test.step(`Verify "${ctaText}" CTA`, async () => {
    const cta = popupPage.getPopupCta(ctaUrl);
    await expect(cta).toBeVisible({ timeout: 30000 });
    await expect(cta).toHaveText(ctaText);
    await expect(cta).toHaveAttribute('href', ctaUrl);
  });

  const verifyCtaOpensNewTab = (ctaUrl, expectedUrl = ctaUrl) => test.step('Click CTA and verify new tab', async () => {
    const newTab = await popupPage.clickCtaInNewTab(ctaUrl);
    await expect(newTab).toHaveURL(expectedUrl, { timeout: 30000 });
    await newTab.close();
  });

  const verifyDismissAndReLogin = ({ path, data }) => test.step('Close, reload, re-login and verify popup', async () => {
    await popupPage.closePopup();

    await popupPage.reload();
    await expect(popupPage.popup).toBeHidden({ timeout: 10000 });

    await popupPage.signOut();
    await popupPage.clearSessionAndOpen(path);
    await popupPage.signIn(data.partnerLevel);

    await expect(popupPage.popup).toBeVisible({ timeout: 30000 });
    await expect(popupPage.popupTitle).toHaveText(data.popupTitle);
  });

  // @milo-popup-submitted-user
  test(`${features[0].name},${features[0].tags}`, async ({ browserName }) => {
    test.skip(browserName === 'firefox', 'IMS re-login is flaky on Firefox in CI');
    const feature = features[0];

    await openAndSignIn(feature);
    await expect(popupPage.popupTitle).toHaveText(feature.data.popupTitle);
    await verifyDismissAndReLogin(feature);
  });

  // @milo-popup-locked-compliance-designation-legal
  test(`${features[1].name},${features[1].tags}`, async () => {
    const feature = features[1];
    const { data } = feature;

    await openAndSignIn(feature);

    await test.step('Verify personalization is applied to text block', async () => {
      await expect(popupPage.personalizedTextBlock).toBeVisible({ timeout: 10000 });
      await expect(popupPage.personalizedTextBlock).toHaveClass(/\bpartner-personalization-processed\b/);
      await expect(popupPage.personalizedTextBlock).toHaveAttribute('data-block-status', 'loaded');
    });

    await verifyCta(data);
    await verifyCtaOpensNewTab(data.ctaUrl, data.newPageUrl);
  });

  // @milo-popup-locked-missing-payment-not-billing-admin
  test(`${features[2].name},${features[2].tags}`, async () => {
    const feature = features[2];

    await openAndSignIn(feature);
    await verifyCta(feature.data);
    await verifyCtaOpensNewTab(feature.data.ctaUrl);
  });

  // @milo-popup-locked-compliance-not-designation-legal
  test(`${features[3].name},${features[3].tags}`, async () => {
    const feature = features[3];

    await openAndSignIn(feature);
    await expect(popupPage.popup).toContainText(feature.data.companyName);
    await verifyCta(feature.data);
    await verifyCtaOpensNewTab(feature.data.ctaUrl);
  });

  // @milo-popup-locked-missing-payment-billing-admin
  test(`${features[4].name},${features[4].tags}`, async () => {
    const feature = features[4];

    await openAndSignIn(feature);
    await verifyCta(feature.data);
  });

  test.describe('Mobile view', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    // @milo-popup-welcome-submitted-user-mobile
    test(`${features[5].name},${features[5].tags}`, async () => {
      const feature = features[5];

      await openAndSignIn(feature);
      await expect(popupPage.popup).toContainText(feature.data.accountName);
      await verifyDismissAndReLogin(feature);
      await expect(popupPage.popup).toContainText(feature.data.accountName);
    });
  });
});

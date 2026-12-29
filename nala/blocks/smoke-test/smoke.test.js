import { expect, test } from '@playwright/test';
import SmokeTest from './smoke.page.js';
import SmokeSpec from './smoke.spec.js';

let smokeTest;
const { features } = SmokeSpec;
const errorFlowCases = features.slice(10, 14);

function isMainBaseUrl(baseURL = '') {
  return (
    baseURL.includes('main--da-dx-partners--adobecom')
    || (baseURL.includes('partners.adobe.com') && !baseURL.includes('stage'))
  );
}

function resolveEnvLink(link, baseURL) {
  if (typeof link === 'string') return link;
  return isMainBaseUrl(baseURL) ? link.main : link.stage;
}

function expectHrefPath(href, expectedPath) {
  expect(new URL(href, 'https://example.com').pathname).toBe(expectedPath);
}

test.describe('Validate Partner Directory pages', () => {
  test.beforeEach(async ({ page, browserName, baseURL }) => {
    smokeTest = new SmokeTest(page);

    if (browserName === 'chromium' && !baseURL.includes('partners.stage.adobe.com')) {
      await page.route('https://www.adobe.com/chimera-api/**', async (route, request) => {
        const newUrl = request.url().replace(
          'https://www.adobe.com/chimera-api',
          'https://14257-chimera.adobeioruntime.net/api/v1/web/chimera-0.0.1',
        );
        route.continue({ url: newUrl });
      });
    }
  });

  async function verifyPartnerLinks(data, baseURL, type = 'directory') {
    const linksToCheck = [];

    if (type === 'directory') {
      linksToCheck.push(
        // Solution Partners
        { element: smokeTest.contactUsLinkSP, expected: data.contactUsSPURL },
        { element: smokeTest.findPartnerLinkSP, expected: data.findPartnerSPURL },
        { element: smokeTest.learnMoreLinkSP, expected: data.learnMoreSPURL },

        // Technology Partners
        { element: smokeTest.contactUsLinkTP, expected: data.contactUsTPURL },
        { element: smokeTest.findPartnerLinkTP, expected: `${baseURL}${data.findPartnerTPURL}` },
        { element: smokeTest.learnMoreLinkTP, expected: `${baseURL}${data.learnMoreTPURL}` },

        // Authorized Resellers
        { element: smokeTest.contactUsLinkAR, expected: data.contactUsARURL },
        { element: smokeTest.findPartnerLinkAR, expected: data.findPartnerARURL },
        { element: smokeTest.learnMoreLinkAR, expected: `${baseURL}${data.learnMoreARURL}` },

        // Adobe Exchange
        { element: smokeTest.visitAdobeExchangeLink, expected: data.visitAdobeExchangeURL },
      );
    } else if (type === 'join') {
      linksToCheck.push(
        // Solution Partners
        { element: smokeTest.learnMoreLinkSP, expected: data.learnMoreSPURL },
        { element: smokeTest.joinNowLinkSP, expected: data.joinNowSPURL },

        // Technology Partners
        { element: smokeTest.learnMoreLinkTP, expected: `${baseURL}${data.learnMoreTPURL}` },
        { element: smokeTest.joinNowLinkTP, expected: `${baseURL}${data.joinNowTPURL}` },

        // Authorized Resellers
        { element: smokeTest.learnMoreLinkAR, expected: `${baseURL}${data.learnMoreARURL}` },
        { element: smokeTest.joinNowLinkAR, expected: `${baseURL}${data.joinNowARURL}` },
      );
    }

    for (const { element, expected } of linksToCheck) {
      await expect(element).toBeVisible({ timeout: 30000 });

      await expect.poll(
        async () => {
          const href = await element.getAttribute('href');
          return href;
        },
        { timeout: 30000 },
      ).toContain(expected);
    }
  }

  test(`${features[0].name},${features[0].tags}`, async ({ baseURL }) => {
    const { path } = features[0];
    await test.step('Go to Partner Directory, verify status code and if gnav is visible', async () => {
      await smokeTest.verifyStatusCode(baseURL);
      await smokeTest.verifyIfGnavIsPresent();
      await smokeTest.verifyIfFooterIsPresent();
    });

    await test.step('Go to Partner Directory Join page and verify status code and if gnav is visible', async () => {
      await smokeTest.verifyStatusCode(`${baseURL}${path}`);
      await smokeTest.verifyIfGnavIsPresent();
      await smokeTest.verifyIfFooterIsPresent();
    });
  });

  test(`${features[1].name},${features[1].tags}`, async ({ page, baseURL }) => {
    const { data } = features[1];

    await test.step('Go to Partner Directory page and verify the links', async () => {
      await page.goto(baseURL);
      await smokeTest.gnav.waitFor({ state: 'visible', timeout: 30000 });
      await verifyPartnerLinks(data, baseURL, 'directory');
    });
  });

  test(`${features[2].name},${features[2].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[2];

    await test.step('Go to Partner Directory Join page and verify the links', async () => {
      await page.goto(`${baseURL}${path}`);
      await verifyPartnerLinks(data, baseURL, 'join');
    });
  });
  test(`${features[3].name},${features[3].tags}`, async ({ page, baseURL, context }) => {
    const { data, path } = features[3];

    await test.step('Go to Partner Directory Join page and verify the links', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Check Becom a Partner button', async () => {
      await smokeTest.becomeAPartnerButton.waitFor({ state: 'visible', timeout: 30000 });
      expect(smokeTest.becomeAPartnerButton).toBeVisible();
      expect(smokeTest.becomeAPartnerButton).toBeEnabled();

      const [newPage] = await Promise.all([
        context.waitForEvent('page'),
        smokeTest.becomeAPartnerButton.click(),
      ]);

      await expect(newPage).toHaveURL(
        new RegExp(data.becomAPartnerUrl),
        { timeout: 30000 },
      );
      await newPage.close();
    });
  });
  test(`${features[4].name},${features[4].tags}`, async ({ page, baseURL, context }) => {
    const { data, path } = features[4];

    await test.step('Go to Partner Directory Join page and verify the links', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Check Becom a Partner button', async () => {
      await smokeTest.findAPartnerButton.waitFor({ state: 'visible', timeout: 30000 });
      expect(smokeTest.findAPartnerButton).toBeVisible();
      expect(smokeTest.findAPartnerButton).toBeEnabled();

      const [newPage] = await Promise.all([
        context.waitForEvent('page'),
        smokeTest.findAPartnerButton.click(),
      ]);

      await expect
        .poll(
          () => newPage.url(),
          { timeout: 30000 },
        )
        .toContain(data.findAPartnerUrl);
      await newPage.close();
    });
  });
  test(`${features[5].name},${features[5].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[5];

    await test.step('Go to Analytics page and log in', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.signInButton.click();
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Check Analytics Card Collection', async () => {
      await smokeTest.collectionBlock.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.collectionBlock.evaluate((element) => {
        element.scrollIntoView({ behavior: 'instant', block: 'start' });
      });
      await smokeTest.cardCollectionSortButton.waitFor({ state: 'visible', timeout: 10000 });
      await expect(smokeTest.collectionBlock).toBeVisible();

      let firstResultNumber;

      await expect.poll(async () => {
        const result = await smokeTest.cardsResults.textContent();
        firstResultNumber = parseInt(result?.match(/\d+/)?.[0] || '0', 10);
        return firstResultNumber;
      }, { timeout: 30000 }).toBeGreaterThan(0);

      await smokeTest.firstFilterButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.firstFilterButton.click();
      await smokeTest.firstFilterList.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.firstFilterCheckbox.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.firstFilterCheckbox.click();
      await smokeTest.loader.waitFor({ state: 'hidden', timeout: 30000 });
      const resultAfterFilter = await smokeTest.cardsResults.textContent();
      const secondResultNumber = parseInt(resultAfterFilter.match(/\d+/)[0], 10);
      await expect(secondResultNumber).toBeLessThan(firstResultNumber);
    });
  });
  test(`${features[6].name},${features[6].tags}`, async ({ page, baseURL, context }) => {
    const { data, path } = features[6];

    await test.step('Go to Sale Center page and log in', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.signInButton.click();
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Check home and sale center buttons', async () => {
      await smokeTest.saleCenterButton.waitFor({ state: 'visible', timeout: 30000 });
      expect(smokeTest.saleCenterButton).toBeVisible();
      expect(smokeTest.saleCenterButton).toBeEnabled();

      const [newPage] = await Promise.all([
        context.waitForEvent('page'),
        smokeTest.saleCenterButton.click(),
      ]);

      await newPage.waitForLoadState('domcontentloaded');
      const newPageUrl = newPage.url();
      expect(newPageUrl).toContain(data.expectedSaleCenterUrl);
      const newPageSmokeTest = new SmokeTest(newPage);
      await newPageSmokeTest.homeButton.waitFor({ state: 'visible', timeout: 30000 });
      await newPageSmokeTest.homeButton.click();

      await expect(newPage).toHaveURL(
        new RegExp(data.homeUrl),
        { timeout: 30000 },
      );
    });
  });
  test(`${features[7].name},${features[7].tags}`, async ({ page, baseURL }) => {
    test.setTimeout(60000);
    const { data, path } = features[7];

    await test.step('Go to Sale Center page and log in', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.signInButton.click();
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 60000 });
    });

    await test.step('Check contact not found page', async () => {
      await expect(page).toHaveURL(
        new RegExp(data.contactNotFoundUrl),
        { timeout: 60000 },
      );
      await smokeTest.findAPartnerButton.waitFor({ state: 'visible', timeout: 30000 });
    });
  });
  test(`${features[8].name},${features[8].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[8];

    await test.step('Go to Search page and log in', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.searchField.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Search for keyword', async () => {
      await smokeTest.waitForSearchResults();
      const numberResultsBeforeSearch = await smokeTest.getResultsCount();

      await smokeTest.searchFor(data.searchKeyword);

      await smokeTest.waitForSearchResults();
      const numberResultsAfterSearch = await smokeTest.getResultsCount();
      await expect(numberResultsBeforeSearch).toBeGreaterThanOrEqual(numberResultsAfterSearch);

      await smokeTest.productFilter.click();
      await smokeTest.productFilterPanel.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.productFilterCheckbox.click();
      await page.waitForTimeout(3000);
      await smokeTest.waitForSearchResults();
      const numberResultsAfterFilter = await smokeTest.getResultsCount();
      await expect(numberResultsAfterFilter).toBeLessThan(numberResultsAfterSearch);
    });
  });
  test(`${features[9].name},${features[9].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[9];

    await test.step('Go to Feedback', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.feedbackButton.waitFor({ state: 'visible', timeout: 30000 });
      await expect(smokeTest.feedbackButton).toBeVisible();
      await expect(smokeTest.feedbackButton).toBeEnabled();
      await smokeTest.feedbackButton.click();
    });
    await test.step('Check Feedback Dialog', async () => {
      await smokeTest.feedbackTitle.waitFor({ state: 'visible', timeout: 30000 });
      await expect(smokeTest.feedbackTitle).toBeVisible();
      await expect(smokeTest.feedbackTitle).toHaveText(data.feedbackTitle);

      await smokeTest.feedbackEmailField.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.feedbackTextArea.waitFor({ state: 'visible', timeout: 30000 });

      await smokeTest.feedbackTextArea.fill(data.feedbackTextArea);
      await smokeTest.feedbackTextArea.press('Enter');

      await expect(smokeTest.feedbackSendButton).toBeVisible();
      await expect(smokeTest.feedbackSendButton).toBeDisabled();

      await smokeTest.feedBackStars3.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.feedBackStars3.click();
      await expect(smokeTest.feedbackSendButton).toBeEnabled();
    });
  });
  errorFlowCases.forEach((feature) => {
    test(`${feature.name},${feature.tags}`, async ({ page, baseURL }) => {
      test.setTimeout(60000);
      await test.step('Go to public home page', async () => {
        await page.goto(`${feature.path}`);
        await page.waitForLoadState('domcontentloaded');

        await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
        await smokeTest.signInButton.click();
        await smokeTest.smokeSignIn(page, baseURL, feature.data.partnerLevel);
        await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 60000 });
      });
      await test.step('Verify error message', async () => {
        await expect(page).toHaveURL(
          new RegExp(feature.data.expectedToSeeInURL),
          { timeout: 60000 },
        );
      });
    });
  });
  test(`${features[14].name},${features[14].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[14];

    await test.step('Log in', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.signInButton.click();
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Check Feedback Dialog', async () => {
      await smokeTest.feedbackButton.waitFor({ state: 'visible', timeout: 30000 });
      await expect(smokeTest.feedbackButton).toBeVisible();
      await expect(smokeTest.feedbackButton).toBeEnabled();
      await smokeTest.feedbackButton.click();

      await smokeTest.feedbackTitle.waitFor({ state: 'visible', timeout: 30000 });
      await expect(smokeTest.feedbackTitle).toBeVisible();
      await expect(smokeTest.feedbackTitle).toHaveText(data.feedbackTitle);

      await expect(smokeTest.feedbackEmailField).not.toBeVisible();
      await smokeTest.feedbackTextArea.waitFor({ state: 'visible', timeout: 30000 });

      await smokeTest.feedbackTextArea.fill(data.feedbackTextArea);
      await smokeTest.feedbackTextArea.press('Enter');

      await expect(smokeTest.feedbackSendButton).toBeVisible();
      await expect(smokeTest.feedbackSendButton).toBeDisabled();

      await smokeTest.feedBackStars3.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.feedBackStars3.click();
      await expect(smokeTest.feedbackSendButton).toBeEnabled();
    });
  });
  test(`${features[15].name},${features[15].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[15];

    await test.step('Go to page with query parameter', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Check Feedback Dialog', async () => {
      await smokeTest.feedbackTitle.waitFor({ state: 'visible', timeout: 30000 });
      await expect(smokeTest.feedbackTitle).toBeVisible();
      await expect(smokeTest.feedbackTitle).toHaveText(data.feedbackTitle);

      await smokeTest.feedbackEmailField.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.feedbackTextArea.waitFor({ state: 'visible', timeout: 30000 });

      await smokeTest.feedbackTextArea.fill(data.feedbackTextArea);
      await smokeTest.feedbackTextArea.press('Enter');

      await expect(smokeTest.feedbackSendButton).toBeVisible();
      await expect(smokeTest.feedbackSendButton).toBeDisabled();

      await smokeTest.feedBackStars3.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.feedBackStars3.click();
      await expect(smokeTest.feedbackSendButton).toBeEnabled();
    });
  });
  test(`${features[16].name},${features[16].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[16];

    await test.step('Go to page with query parameter', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Verify Footer Public Page', async () => {
      await smokeTest.globalFooter.waitFor({ state: 'visible', timeout: 30000 });
      await expect(smokeTest.globalFooter).toBeVisible();
      await smokeTest.verifyFooterSocialMediaIcons(data);
    });
    await test.step('Verify Footer Protected Page', async () => {
      await smokeTest.signInButton.click();
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.globalFooter.waitFor({ state: 'visible', timeout: 30000 });
      await expect(smokeTest.globalFooter).toBeVisible();
      await smokeTest.verifyFooterSocialMediaIcons(data);
    });
  });
  test(`${features[17].name},${features[17].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[17];

    await test.step('Verify Footer on 404 page', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.globalFooter.waitFor({ state: 'visible', timeout: 30000 });
      await expect(smokeTest.globalFooter).toBeVisible();
      await smokeTest.verifyFooterSocialMediaIcons(data);
    });
    await test.step('Verify Footer React Include Page', async () => {
      await page.goto(`${baseURL}${data.reactIncludePage}`);
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.globalFooter.waitFor({ state: 'visible', timeout: 30000 });
      await expect(smokeTest.globalFooter).toBeVisible();
      await smokeTest.verifyFooterSocialMediaIcons(data);
    });
  });
  test(`${features[18].name},${features[18].tags}`, async ({ page, baseURL }) => {
    test.setTimeout(60000);
    const { data, path } = features[18];

    await test.step('Go to home page and Log in', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.signInButton.click();
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 60000 });

      await page.waitForURL(new RegExp(`${data.homeUrl}#?$`), { timeout: 60000 });
      await expect(page).toHaveURL(new RegExp(`${data.homeUrl}#?$`));
    });

    await test.step('Log out and verify redirect page', async () => {
      await smokeTest.signOut();
      await page.waitForURL(new RegExp(`${path}#?$`), { timeout: 60000 });
      await expect(page).toHaveURL(new RegExp(`${path}#?$`));
    });
  });
  test(`${features[19].name},${features[19].tags}`, async ({ page, baseURL, browserName }) => {
    test.skip(browserName === 'firefox', 'Skip on Firefox');
    const { data, path } = features[19];

    await test.step('Go to public asset page and verify the links', async () => {
      await page.goto(`${baseURL}${path}`);
      await page.waitForLoadState('domcontentloaded');
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
    });

    await test.step('Click View button and verify asset opens successfully', async () => {
      const viewButton = smokeTest.viewAssetButton;
      await viewButton.waitFor({ state: 'visible', timeout: 30000 });
      const [newPage, pdfRequest] = await Promise.all([
        page.context().waitForEvent('page'),
        page.waitForRequest(
          (request) => request.url().includes(data.expectedURL),
          { timeout: 30000 },
        ),
        viewButton.click({ force: true }),
      ]);

      expect(newPage).toBeTruthy();
      expect(pdfRequest.url()).toContain(data.expectedURL);
    });
  });
  test(`${features[20].name},${features[20].tags}`, async ({ page, baseURL, browserName }) => {
    test.skip(browserName === 'firefox', 'Skip on Firefox');
    test.setTimeout(60000);
    const { data, path } = features[20];

    await test.step('Go to public asset page and verify the links', async () => {
      await page.goto(`${baseURL}${path}`);
      await page.getByRole('button', { name: 'Sign In' }).click();
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await page.waitForLoadState('domcontentloaded');
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
      await expect(smokeTest.viewAssetButton).toBeVisible();
    });

    await test.step('Validate Download button is visible and link is correct', async () => {
      const downloadButton = smokeTest.downloadAssetButton;
      await downloadButton.waitFor({ state: 'visible', timeout: 30000 });

      const href = await downloadButton.getAttribute('href');
      expect(href).toContain(data.expectedURL);
    });

    await test.step('Click View button and verify asset opens successfully', async () => {
      const viewButton = smokeTest.viewAssetButton;
      await viewButton.waitFor({ state: 'visible', timeout: 30000 });

      const context = page.context();
      const [newPage, pdfRequest] = await Promise.all([
        context.waitForEvent('page', { timeout: 30000 }),
        context.waitForEvent(
          'request',
          { predicate: (request) => request.url().includes(data.expectedURL), timeout: 30000 },
        ),
        viewButton.click(),
      ]);

      expect(newPage).toBeTruthy();
      expect(pdfRequest.url()).toContain(data.expectedURL);
    });
  });
  test(`${features[21].name},${features[21].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[21];

    await test.step('Go to Search page and log in', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.searchField.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Search for keyword', async () => {
      await smokeTest.waitForSearchResults();
      await smokeTest.searchFor(data.searchKeyword);
      await smokeTest.searchField.press('Enter');
      await smokeTest.waitForSearchResults();
    });
    await test.step('Verify asset preview link', async () => {
      const matchingCards = smokeTest.assetPreviewCards.filter({ has: page.locator('.card-title', { hasText: data.searchKeyword }) });
      await expect(matchingCards).toHaveCount(2);
      const expectedPreviewLink = matchingCards.locator(`a.card-btn[href*="${data.previewURL}"]`);
      await expect(expectedPreviewLink).toHaveCount(1);
    });
  });
  test(`${features[22].name},${features[22].tags}`, async ({ page, baseURL, browserName }) => {
    test.skip(browserName === 'firefox', 'Skip on Firefox');
    const { data, path } = features[22];
    test.setTimeout(60000);

    await test.step('Go to Search page and log in', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.searchField.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Search for keyword', async () => {
      await smokeTest.waitForSearchResults();
      await smokeTest.searchFor(data.searchKeyword);
      await smokeTest.searchField.press('Enter');
      await smokeTest.waitForSearchResults();
    });
    await test.step('Verify asset preview link', async () => {
      const card = smokeTest.getCardByTitle(data.title);
      const previewLink = card.locator('a.card-btn');

      await card.waitFor({ state: 'visible', timeout: 30000 });
      await expect(previewLink).toHaveCount(1);
      await expect(previewLink).toHaveAttribute('href', expect.stringContaining(data.previewURL));

      const [newPage] = await Promise.all([
        page.context().waitForEvent('page'),
        previewLink.click(),
      ]);

      await newPage.waitForURL(new RegExp(`${data.previewURL}#?$`), { timeout: 30000 });
      await expect(newPage).toHaveURL(new RegExp(`${data.previewURL}#?$`));

      const newPageSmokeTest = new SmokeTest(newPage);

      await test.step('Validate Download button is visible and link is correct', async () => {
        const downloadButton = newPageSmokeTest.downloadAssetButton;
        await downloadButton.waitFor({ state: 'visible', timeout: 60000 });
        const href = await downloadButton.getAttribute('href');
        expect(new URL(href).pathname).toContain(data.expectedURL);
      });

      await test.step('Click View button and verify asset opens successfully', async () => {
        const viewButton = newPageSmokeTest.viewAssetButton;
        await viewButton.waitFor({ state: 'visible', timeout: 30000 });
        const pdfRequestPromise = newPage.context().waitForEvent(
          'request',
          (request) => request.url().includes(data.expectedURL),
          { timeout: 30000 },
        );
        await viewButton.click();
        const pdfRequest = await pdfRequestPromise;
        expect(pdfRequest.url()).toContain(data.expectedURL);
      });
    });
  });
  test(`${features[23].name},${features[23].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[23];

    await test.step('Go to public asset page and verify the links', async () => {
      await page.goto(`${baseURL}${path}`);
      await page.waitForLoadState('domcontentloaded');

      const expectedURL = `${baseURL}${data.expectedURL}`;

      await expect(page).toHaveURL(
        new RegExp(`${expectedURL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}#?$`),
        { timeout: 30000 },
      );

      const isStage = baseURL.includes('stage');

      if (isStage) {
        return;
      }
      await smokeTest.registerButton.waitFor({ state: 'visible', timeout: 30000 });
      await expect(smokeTest.registerButton).toHaveAttribute('href', expect.stringContaining(data.registedURL));
    });
  });
  test(`${features[24].name},${features[24].tags}`, async ({ page, baseURL }) => {
    test.setTimeout(60000);
    const { data, path } = features[24];

    await test.step('Go to Search page and log in', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.searchField.waitFor({ state: 'visible', timeout: 30000 });
    });
    await test.step('Search for keyword', async () => {
      await smokeTest.waitForSearchResults();
      await smokeTest.searchFor(data.searchKeyword);
      await smokeTest.searchField.press('Enter');
      await smokeTest.waitForSearchResults();
    });
    await test.step('Verify asset preview link', async () => {
      const card = smokeTest.getCardByTitle(data.title);
      const previewLink = card.locator('a.card-btn');

      await card.waitFor({ state: 'visible', timeout: 30000 });
      await expect(previewLink).toHaveCount(1);
      await expect(previewLink).toHaveAttribute('href', expect.stringContaining(data.assetURL));

      const [newPage] = await Promise.all([
        page.context().waitForEvent('page', { timeout: 60000 }),
        previewLink.click(),
      ]);

      await newPage.waitForURL(new RegExp(`${data.assetURL}#?$`), { timeout: 60000 });
      await expect(newPage).toHaveURL(new RegExp(`${data.assetURL}#?$`));
    });
  });
  test(`${features[25].name},${features[25].tags}`, async ({ page, baseURL, context }) => {
    const { data, path } = features[25];

    await test.step('Go to page and find asset redirect CTA', async () => {
      await page.goto(`${baseURL}${path}`);
      await smokeTest.assetRedirectCta.waitFor({ state: 'visible', timeout: 30000 });
    });

    await test.step('Verify CTA href points to restricted preview URL', async () => {
      const href = await smokeTest.assetRedirectCta.getAttribute('href');
      expectHrefPath(href, data.assetRedirectCtaHref);
    });

    await test.step('Click CTA and validate new tab stage and prod behavior', async () => {
      const [assetPage] = await Promise.all([
        context.waitForEvent('page'),
        smokeTest.assetRedirectCta.click(),
      ]);

      await assetPage.waitForLoadState('domcontentloaded');
      await expect
        .poll(
          () => new URL(assetPage.url()).pathname,
          { timeout: 30000 },
        )
        .toBe(resolveEnvLink(data.expectedLandingPath, baseURL));
      await assetPage.close();
    });
  });
  test(`${features[26].name},${features[26].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[26];

    await test.step('Go to public home page and log in', async () => {
      await page.goto(`${baseURL}${path}`);
      await page.waitForLoadState('domcontentloaded');
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.signInButton.click();
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    });

    await test.step('Verify partner agreement popup', async () => {
      await smokeTest.agreementPopup.waitFor({ state: 'visible', timeout: 30000 });
    });
  });
  test(`${features[27].name},${features[27].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[27];

    await test.step('Go to public home page and log in', async () => {
      await page.goto(`${baseURL}${path}`);
      await page.waitForLoadState('domcontentloaded');
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.signInButton.click();
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    });

    await test.step('Verify partner agreement popup', async () => {
      await expect(smokeTest.pxTeamButton).not.toBeVisible();
    });
  });
  test(`${features[28].name}, ${features[28].tags}`, async ({ page, baseURL }) => {
    const { data, path } = features[28];

    await test.step('Go to Document Cloud technology program page', async () => {
      await page.goto(`${baseURL}${path}`);
      await page.waitForLoadState('domcontentloaded');
    });

    await test.step('Verify redirection to DC info page', async () => {
      const escaped = data.expectedURL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      await expect(page).toHaveURL(new RegExp(escaped), { timeout: 30000 });
      expect(page.url()).not.toContain(path);
    });
  });
  test(`${features[29].name},${features[29].tags}`, async ({ page, baseURL, context }) => {
    const { data, path } = features[29];

    await test.step('Go to home page and log in as Platinum user', async () => {
      await page.goto(`${baseURL}${path}`);
      await page.waitForLoadState('domcontentloaded');
      await smokeTest.signInButton.waitFor({ state: 'visible', timeout: 30000 });
      await smokeTest.signInButton.click();
      await smokeTest.smokeSignIn(page, baseURL, data.partnerLevel);
      await smokeTest.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    });

    await test.step('Verify journey tiles load and tabs are visible', async () => {
      await expect(smokeTest.journeyTiles.first()).toBeVisible({ timeout: 30000 });
      await expect(smokeTest.getJourneyTab(data.todoTab)).toBeVisible();
      await expect(smokeTest.getJourneyTab(data.completedTab)).toBeVisible();
    });

    await test.step('Verify first uncompleted tile has suggested-next treatment and Open CTA', async () => {
      await expect(smokeTest.recommendedTile).toBeVisible();
      await expect(smokeTest.recommendedTileLabel).toHaveText(new RegExp(data.suggestedLabel, 'i'));
      await expect(smokeTest.recommendedTileCta).toBeVisible();
      await expect(smokeTest.recommendedTileCta).toHaveText(data.ctaText);
      await expect(smokeTest.recommendedTileCta).toHaveAttribute('href', /.+/);
    });

    await test.step('Click Open and verify destination loads in a new tab', async () => {
      const href = await smokeTest.recommendedTileCta.getAttribute('href');

      const [newTab] = await Promise.all([
        context.waitForEvent('page'),
        smokeTest.recommendedTileCta.click(),
      ]);

      await newTab.waitForLoadState('domcontentloaded');
      await expect(newTab).toHaveURL(new RegExp(new URL(href, baseURL).pathname), { timeout: 30000 });
      await newTab.close();
    });
  });
});

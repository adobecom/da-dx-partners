import { expect } from '@playwright/test';

export default class SearchPage {
  constructor(page) {
    this.page = page;
    this.searchField = page.getByRole('searchbox', { name: 'Search' });
    this.searchAllResults = page.getByRole('button', { name: 'All', exact: true });
    this.mostRelevant = page.getByRole('button', { name: 'most relevant' });
    this.mostRecent = page.getByRole('button', { name: 'most recent' });
    this.card = page.locator('.search-card');
    this.cardTilte = page.locator('.card-title').nth(0);
    this.cardDate = page.locator('.card-date');
    this.cardSize = page.locator('.card-size');
    this.cardDescription = page.locator('.card-description');
    this.fileIcon = page.locator('.file-icon');
    this.clearSearch = page.getByRole('button', { name: 'Reset' });
    this.trainingButton = page.getByRole('button', { name: 'Trainings' });
    this.trainingPreviewButton = page.locator('.card-icons').nth(0);
    this.journeyPhaseFilter = page.getByRole('button', { name: 'Journey Phase' });
    this.exploreCheckBox = page.getByRole('checkbox', { name: 'Explore' });
    this.discoverCheckBox = page.getByRole('checkbox', { name: 'Discover' });
    this.functionalityFilter = page.getByRole('button', { name: 'Functionality' });
    this.analysisInsgightCheckBox = page.getByRole('checkbox', { name: 'Analysis & Insights' });
    this.businessSolutionFilter = page.getByRole('button', { name: 'Business Solutions' });
    this.b2bCheckBox = page.getByRole('checkbox', { name: 'B2B Orchestration' });
    this.crossFunctionalCheckBox = page.getByRole('checkbox', { name: 'Cross-functional Collaboration' });
    this.assetTitlePreview = page.locator('.asset-preview-block-header');
    this.assetPreviewImage = page.locator('.asset-preview-block-details-right img');
    this.assetDate = page.locator('p').filter({ hasText: 'Date:' });
    this.assetSummary = page.locator('p').filter({ hasText: 'Summary:' });
    this.assetType = page.locator('p').filter({ hasText: 'Type:' });
    this.assetTags = page.locator('p').filter({ hasText: 'Tags:' });
    this.assetSize = page.locator('p').filter({ hasText: 'Size:' });
    this.viewAssetButton = page.locator('.asset-preview-block-actions').getByRole('link', { name: 'View' });
    this.downloadAssetButton = page.getByRole('link', { name: 'Download PDF' });
    this.downloadImageButton = page.getByRole('link', { name: 'Download Image' });
    this.downloadPPTButton = page.getByRole('link', { name: 'Download PPT' });
    this.downloadZIPButton = page.getByRole('link', { name: 'Download ZIP' });
    this.searchAllAssetsButton = page.getByRole('link', { name: 'Search All Assets' });
    this.training = page.locator("//p[@id='titletext' and contains(text(),'Adobe Digital Experience Partner Training')]");
    this.loader = page.locator('.progress-circle-wrapper');
    this.clearAll = page.getByRole('button', { name: 'Clear all' });
    this.oneTrustBanner = page.getByRole('button', { name: 'Enable all' });
    this.journeyPhaseFilterPanel = page.getByRole('list').filter({ hasText: 'Discover Explore Evaluate Use' });
    this.functionalityFilterPanel = page.getByRole('list').filter({ hasText: 'Data Activation Analysis &' });
    this.restrictedMessageBox = page.locator('.text-block.con-block');
    this.industriesHeader = page.locator('.filter', { has: page.getByRole('button', { name: 'Industries' }) });
    this.contentTypeHeader = page.locator('.filter', { has: page.getByRole('button', { name: 'Content Type' }) });
    this.topicHeader = page.locator('.filter', { has: page.getByRole('button', { name: 'Topic' }) });
    this.journeyPhaseHeader = page.locator('.filter', { has: page.getByRole('button', { name: 'Journey Phase' }) });
    this.errorHeading = page.locator('.heading-xxl');
    this.hubLogo = page.locator('a.feds-brand').filter({ has: page.locator('img[src*="px-hub-logo"]') });
    this.watchVideoButton = page.getByRole('button', { name: 'Watch Video' });
    this.videoPlayer = page.locator('asset-preview.asset-preview-block video');
    this.firstCard = page.locator('.card-header .card-title').first();
    this.secondCard = page.locator('search-card:nth-child(2) > .search-card > .card-header');
    this.thirdCard = page.locator('search-card:nth-child(3) > .search-card > .card-header');
    this.regionFilter = page.getByRole('button', { name: 'Region' });
    this.naRegionCheckBox = page.getByRole('checkbox', { name: 'North America' });
    this.naRegionPreviewButton = page.locator('search-card').filter({ hasText: 'DXP-Automation-Regions-NA' }).getByLabel('Open in');
    this.card1 = page.locator('.card-text').first();
    this.card2 = page.locator('single-partner-card:nth-child(2) > .single-partner-card > .card-content > .card-text');
    this.card3 = page.locator('single-partner-card:nth-child(3) > .single-partner-card > .card-content > .card-text');
  }

  async getCardTitle() {
    await this.cardTilte.first().waitFor({ state: 'visible', timeout: 15000 });
    await expect(this.cardTilte.first()).not.toHaveText('', { timeout: 15000 });
    const titleText = (await this.cardTilte.first().textContent())?.trim() ?? '';
    return titleText;
  }

  async getCardDate() {
    const dateText = (await this.cardDate.textContent()).trim();
    return dateText;
  }

  async getCardSize() {
    const sizeText = (await this.cardSize.textContent()).trim();
    return sizeText;
  }

  getCardByTitle(title) {
    return this.page.locator('.search-card').filter({ hasText: title }).first();
  }

  async clickCard(card, timeout = 30000) {
    await expect(card).toBeVisible({ timeout });

    try {
      await card.click({ timeout });
    } catch {
      await card.click({ force: true });
    }
  }

  getCardDateLocator(card) {
    return card.locator('.card-date');
  }

  getCardSizeLocator(card) {
    return card.locator('.card-size');
  }

  getCardTagByText(card, tagText) {
    return card.locator('.card-tag').filter({ hasText: tagText });
  }

  async waitForCardToExpand(card, timeout = 30000) {
    await expect.poll(
      async () => {
        const classList = await card.evaluate((el) => el.classList.toString());
        return classList.includes('expanded');
      },
      { timeout },
    ).toBe(true);
  }

  getExpandedCard() {
    return this.page.locator('.search-card.expanded');
  }

  async verifyCardTag(card, tagText) {
    const tag = this.getCardTagByText(card, tagText);
    await expect(tag).toBeVisible({ timeout: 30000 });
    const text = await tag.textContent();
    expect(text.trim()).toBe(tagText);
  }

  getCardButtonLink(card, expectedUrl) {
    return card.locator(`a[href="${expectedUrl}"]`);
  }

  async verifyCardButtonLink(card, expectedUrl) {
    const buttonLink = this.getCardButtonLink(card, expectedUrl);
    await expect(buttonLink).toBeVisible();
    const href = await buttonLink.getAttribute('href');
    expect(href).toBe(expectedUrl);
  }

  async getNumberOfResults() {
    const text = await this.searchAllResults.textContent();
    const match = text.match(/\((\d+)\)/);
    const numberResults = Number(match[1]);
    return numberResults;
  }

  async waitForNumberOfResults(expectedMin, timeout = 30_000) {
    await expect
      .poll(
        async () => {
          const text = await this.searchAllResults.textContent();
          const match = text?.match(/\((\d+)\)/);
          return match ? Number(match[1]) : 0;
        },
        { timeout },
      )
      .toBeGreaterThanOrEqual(expectedMin);
  }

  async waitForResultsToSettle() {
    await this.loader.waitFor({ state: 'hidden', timeout: 30000 });
  }

  async verifyAssetDetails(input) {
    const {
      assetTitle,
      assetDateValue,
      assetSummaryValue,
      assetTypeValue,
      assetTagsValue,
      assetSizeValue,
    } = input;

    // Title
    await expect(this.assetTitlePreview).toBeVisible();
    await expect(this.assetTitlePreview.locator('p'))
      .toHaveText(assetTitle, { timeout: 30000 });
    await expect(this.downloadPPTButton).toBeHidden();
    // Date
    if (assetDateValue !== undefined) {
      const assetDate = (await this.assetDate.textContent())
        .replace('Date: ', '')
        .trim();
      await expect(assetDate).toContain(assetDateValue);
    }
    // Summary
    if (assetSummaryValue !== undefined) {
      const assetSummary = (await this.assetSummary.textContent())
        .replace('Summary: ', '')
        .trim();
      await expect(assetSummary).toBe(assetSummaryValue);
    } else {
      await expect(this.assetSummary).toBeVisible();
    }
    // Type
    if (assetTypeValue !== undefined) {
      const assetType = (await this.assetType.textContent())
        .replace('Type: ', '')
        .trim();
      await expect(assetType).toBe(assetTypeValue);
    }
    // Tags
    if (assetTagsValue !== undefined) {
      const tagsText = await this.assetTags.textContent();
      const tags = tagsText
        .replace('Tags: ', '')
        .trim()
        .toLowerCase();
      for (const tag of assetTagsValue) {
        await expect(tags).toContain(tag.toLowerCase());
      }
    }
    // Size
    if (assetSizeValue !== undefined) {
      const size = (await this.assetSize.textContent())
        .replace('Size: ', '')
        .trim();
      await expect(size).toContain(assetSizeValue);
    }
  }

  async verifyPreviewMessage(data) {
    const message = this.restrictedMessageBox.filter({ hasText: data.textBlock });
    await expect(message).toBeVisible();
    await expect(message).toContainText(data.textBlock);
    await expect(message.locator('a')).toHaveText(data.link[0].text);
  }

  async clickLinkFromMessage(messageText, linkText) {
    const message = this.restrictedMessageBox.filter({ hasText: messageText });
    const link = message.locator('a', { hasText: linkText });
    await link.click();
  }

  getFilterCount(filterName) {
    return this.page
      .locator('.filter', { has: this.page.getByRole('button', { name: filterName }) })
      .locator('.filter-selected-tags-count-btn');
  }

  getCardPreviewButton(card) {
    return card.locator('a.card-btn[aria-label="Open in"]');
  }

  async verifyAllCardTags(card, expectedTags) {
    const tagElements = card.locator('.card-tags-wrapper .card-tag');
    await expect(tagElements).toHaveCount(expectedTags.length, { timeout: 15000 });

    const actualTags = [];
    for (let i = 0; i < expectedTags.length; i += 1) {
      const tag = tagElements.nth(i);

      await expect(tag).toBeVisible();

      actualTags.push(
        ((await tag.textContent()) ?? '').trim().toLowerCase(),
      );
    }
    const normalizedExpected = expectedTags.map((tag) => tag.trim().toLowerCase());
    expect(actualTags).toEqual(normalizedExpected);
  }

  async verifyCardPreviewButtonLink(card, expectedUrl) {
    const buttonLink = this.getCardPreviewButton(card);
    await expect(buttonLink).toBeVisible({ timeout: 30000 });
    await expect(buttonLink).toHaveAttribute('target', '_blank');
    const href = await buttonLink.getAttribute('href');
    expect(href).toContain(expectedUrl);
  }

  async verifyCardVideoIcon(card) {
    await expect(card.locator('.file-icon')).toBeVisible({ timeout: 30000 });
  }

  async verifyExpandedNetstorageAsset(card, data) {
    const cardDate = this.getCardDateLocator(card);
    await expect(cardDate).toContainText(data.lastModifiedDate);

    const cardSize = this.getCardSizeLocator(card);
    await expect(cardSize).toContainText(data.cardSize);

    await expect(card.getByText(data.description, { exact: true })).toBeVisible({ timeout: 30000 });

    await this.verifyAllCardTags(card, data.cardTags);

    await this.verifyCardVideoIcon(card);
    await this.verifyCardPreviewButtonLink(card, data.previewUrl);
  }

  async verifyImageThumbnail(expectedThumbnailPath) {
    await expect(this.assetPreviewImage).toBeVisible({ timeout: 30000 });
    const src = await this.assetPreviewImage.getAttribute('src');
    expect(src).toContain(expectedThumbnailPath);
  }

  getRegionPreviewButton(assetTitle) {
    return this.page
      .locator('search-card')
      .filter({ hasText: assetTitle })
      .getByLabel('Open in');
  }

  async expandCardByTitle(title) {
    const card = this.getCardByTitle(title);
    await expect(card).toBeVisible({ timeout: 5000 });
    await this.clickCard(card, 5000);
    await expect(card).toHaveClass(/expanded/, { timeout: 5000 });
    const expandedCard = this.getExpandedCard().filter({ hasText: title }).first();
    await expect(expandedCard).toBeVisible({ timeout: 5000 });
    return expandedCard;
  }

  getPreviewButton(expandedCard) {
    return expandedCard.getByLabel('Open in').first();
  }

  async openPreview(expandedCard) {
    const previewButton = this.getPreviewButton(expandedCard);
    await expect(previewButton).toBeVisible({ timeout: 10000 });

    const [previewPage] = await Promise.all([
      this.page.context().waitForEvent('page', { timeout: 30000 }),
      previewButton.click(),
    ]);
    await previewPage.waitForLoadState('domcontentloaded');
    return previewPage;
  }

  getPreviewTags(previewPage) {
    return previewPage
      .locator('.asset-preview-block-details-left p')
      .filter({ hasText: 'Tags:' });
  }

  get collectionCards() {
    return this.page.locator('.card-wrapper');
  }

  async loadAllCollectionCards({ stableChecks = 3, interval = 1000, maxTime = 30000 } = {}) {
    const start = Date.now();
    let lastCount = -1;
    let stable = 0;

    while (stable < stableChecks && Date.now() - start < maxTime) {
      await this.collectionCards.last().scrollIntoViewIfNeeded();
      await this.page.mouse.wheel(0, 2000);
      await this.page.waitForTimeout(interval);

      const count = await this.collectionCards.count();
      stable = count === lastCount ? stable + 1 : 0;
      lastCount = count;
    }

    return lastCount;
  }

  async validateExpandedCardTags(title, tags) {
    await expect(async () => {
      const card = await this.expandCardByTitle(title);
      await Promise.all(
        tags.map((tagText) => expect(this.getCardTagByText(card, tagText))
          .toBeVisible({ timeout: 5000 })),
      );
    }).toPass({ timeout: 45000, intervals: [1000, 2000, 5000] });

    return this.getExpandedCard().filter({ hasText: title }).first();
  }

  async validatePreviewTags(expandedCard, previewTags) {
    const previewPage = await this.openPreview(expandedCard);
    try {
      await expect(this.getPreviewTags(previewPage))
        .toHaveText(previewTags, { timeout: 30000 });
    } finally {
      await previewPage.close();
    }
  }

  async isVideoPlaying() {
    if (await this.videoPlayer.count() === 0) return false;
    return this.videoPlayer.first().evaluate(
      (video) => !video.paused && !video.ended && video.readyState > 2 && video.currentTime > 0,
    );
  }

  async verifyVideoPlaying(timeout = 30000) {
    await expect.poll(() => this.isVideoPlaying(), {
      timeout,
      message: 'Video is not playing',
    }).toBe(true);
  }

  async verifyVideoNotPlaying(timeout = 10000) {
    await expect.poll(() => this.isVideoPlaying(), {
      timeout,
      message: 'Video should not be playing',
    }).toBe(false);
  }
}

import { expect } from '@playwright/test';

export default class VideoChapters {
  constructor(page) {
    this.page = page;
    this.videoPlayer = page.locator('asset-preview.asset-preview-block video');
    this.videoChapters = page.locator('.video-chapters');
    this.chapterCount = page.locator('.video-chapters .chapter-count');
    this.chapterTitle = page.locator('#chapter-1 .chapter-content .chapter-title');
    this.chapterDescription = page.locator('#chapter-1 .chapter-content .chapter-description');
    this.chapterTime = page.locator('#chapter-1 .start-time');
    this.chapterCopyButton = page.locator('#chapter-1 .share-button');
    this.chapterCopyCheckmark = page.locator('#chapter-1 .share-button img[src*="check"]');
    this.hideChaptersButton = page.getByRole('button', { name: 'Hide chapters' });
    this.showChaptersButton = page.getByRole('button', { name: 'Show chapters' });
    this.fullscreenButton = page.getByRole('button', { name: 'Toggle fullscreen' });
    this.playNextChapterButton = page.locator('.player-next-chapter');
    this.chapterItems = page.locator('.video-chapters article.chapter .chapter-select');
    this.progressTracks = page.locator('.video-chapters article.chapter .progress-track');
    this.progressFills = page.locator('.video-chapters article.chapter .progress-track .progress-fill');
  }

  chapterButton(number) {
    return this.page.locator(`#chapter-${number} .chapter-select`);
  }

  async scrollToChapters() {
    await this.videoChapters.evaluate((element) => {
      element.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
  }

  async isVideoPlaying() {
    return this.videoPlayer.evaluate((v) => !v.paused && v.currentTime > 0);
  }

  async waitForPlayback(timeout = 15000) {
    await expect.poll(() => this.isVideoPlaying(), { timeout }).toBe(true);
  }

  async clickChapter(chapter) {
    await chapter.scrollIntoViewIfNeeded();
    await chapter.click();
  }

  async clickLastChapter() {
    await this.clickChapter(this.chapterItems.last());
  }

  async isFullscreen() {
    return this.page.evaluate(() => !!document.fullscreenElement);
  }

  async areChaptersInFullscreen() {
    return this.videoChapters.evaluate((el) => !!document.fullscreenElement?.contains(el));
  }
}

import { test, expect } from '@playwright/test';
import SignInPage from '../signin/signin.page.js';
import videoChaptersSpec from './video-chapters.spec.js';
import VideoChaptersPage from './video-chapters.page.js';

const { features } = videoChaptersSpec;

let videoChaptersPage;
let signInPage;

async function openAndSignIn(page, path, partnerLevel) {
  await test.step('Go to video page', async () => {
    await page.goto(path);
    await page.waitForLoadState('domcontentloaded');
    await signInPage.signInButton.click();
  });

  await test.step('Sign in', async () => {
    await signInPage.signIn(page, partnerLevel);
    await signInPage.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
  });
}

async function verifyPlayerAndChapters() {
  await test.step('Verify video player and chapter panel are visible', async () => {
    await videoChaptersPage.scrollToChapters();
    await expect(videoChaptersPage.videoPlayer).toBeVisible();
    await expect(videoChaptersPage.videoChapters).toBeVisible();
  });
}

test.describe('Video Chapters', () => {
  test.beforeEach(async ({ page }) => {
    videoChaptersPage = new VideoChaptersPage(page);
    signInPage = new SignInPage(page);
  });

  test(`${features[0].name},${features[0].tags}`, async ({ page }) => {
    const { data, path } = features[0];

    await openAndSignIn(page, path, data.partnerLevel);
    await verifyPlayerAndChapters();

    await test.step('Verify first chapter content', async () => {
      await expect(videoChaptersPage.chapterCount).toHaveText(data.chapterCount);
      await expect(videoChaptersPage.chapterTitle).toHaveText(data.chapterTitle);
      await expect(videoChaptersPage.chapterDescription).toHaveText(data.chapterDescription);
      await expect(videoChaptersPage.chapterTime).toHaveText(data.chapterTime);
      await expect(videoChaptersPage.chapterCopyButton).toBeVisible();
      await expect(videoChaptersPage.hideChaptersButton).toBeVisible();
    });
  });

  test(`${features[1].name},${features[1].tags}`, async ({ page }) => {
    const { data, path } = features[1];

    await openAndSignIn(page, path, data.partnerLevel);
    await verifyPlayerAndChapters();

    await test.step('Hide chapter panel', async () => {
      await videoChaptersPage.hideChaptersButton.click();
      await expect(videoChaptersPage.videoChapters).toBeHidden();
    });

    await test.step('Show chapter panel again', async () => {
      await videoChaptersPage.showChaptersButton.click();
      await expect(videoChaptersPage.videoChapters).toBeVisible();
    });

    await test.step('Enter fullscreen and verify chapter panel is hidden', async () => {
      await videoChaptersPage.fullscreenButton.click();
      await expect.poll(() => videoChaptersPage.isFullscreen(), { timeout: 10000 }).toBe(true);
      expect(await videoChaptersPage.areChaptersInFullscreen()).toBe(false);
    });
  });

  test(`${features[2].name},${features[2].tags}`, async ({ page }) => {
    const { data, path } = features[2];

    await openAndSignIn(page, path, data.partnerLevel);
    await verifyPlayerAndChapters();

    await test.step('Verify Up Next shows the next chapter', async () => {
      await expect(videoChaptersPage.playNextChapterButton).toContainText(data.firstNextChapter);
    });

    await test.step('Click second chapter and verify video plays and Up Next updates', async () => {
      await videoChaptersPage.clickChapter(videoChaptersPage.chapterButton(2));
      await videoChaptersPage.waitForPlayback();
      await expect(videoChaptersPage.playNextChapterButton).toContainText(data.secondNextChapter);
    });

    await test.step('Click last chapter and verify Up Next is hidden', async () => {
      await videoChaptersPage.clickLastChapter();
      await expect(videoChaptersPage.playNextChapterButton).toBeHidden({ timeout: 10000 });
    });
  });

  test(`${features[3].name},${features[3].tags}`, async ({ page }) => {
    test.setTimeout(60000);
    const { data, path } = features[3];

    await openAndSignIn(page, path, data.partnerLevel);
    await verifyPlayerAndChapters();

    await test.step('Click last chapter and verify video plays', async () => {
      await videoChaptersPage.clickLastChapter();
      await videoChaptersPage.waitForPlayback();
    });

    await test.step('Verify progress bars of all previous chapters are 100% filled', async () => {
      const fillCount = await videoChaptersPage.progressFills.count();
      expect(fillCount).toBeGreaterThan(1);

      for (let i = 0; i < fillCount - 1; i += 1) {
        await expect(
          videoChaptersPage.progressFills.nth(i),
          `Chapter ${i + 1} progress should be ${data.fullProgress}`,
        ).toHaveAttribute('style', new RegExp(`width:\\s*${data.fullProgress}`));
      }
    });

    await test.step('Verify Up Next is hidden', async () => {
      await expect(videoChaptersPage.playNextChapterButton).toBeHidden({ timeout: 10000 });
    });
  });

  test(`${features[4].name},${features[4].tags}`, async ({ page, context, browserName }) => {
    const { data, path } = features[4];

    if (browserName === 'chromium') {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    }

    await openAndSignIn(page, path, data.partnerLevel);
    await verifyPlayerAndChapters();

    await test.step('Click chapter copy button and verify checkmark is visible', async () => {
      await expect(videoChaptersPage.chapterCopyButton).toBeVisible();
      await videoChaptersPage.chapterCopyButton.click();
      await expect(videoChaptersPage.chapterCopyCheckmark).toBeVisible({ timeout: 5000 });
    });
  });
});

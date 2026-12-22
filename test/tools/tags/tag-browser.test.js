import { expect } from '@esm-bundle/chai';

const importMap = document.createElement('script');
importMap.type = 'importmap';
importMap.textContent = JSON.stringify({
  imports: {
    'https://da.live/nx/deps/lit/lit-core.min.js': '/node_modules/@adobecom/milo/libs/deps/lit-all.min.js',
    'https://da.live/nx/utils/styles.js': 'data:text/javascript,export default async () => new CSSStyleSheet();',
  },
});
document.head.append(importMap);
await import('../../../eds/tools/tags/tag-browser.js');

describe('tag-browser', () => {
  let browser;

  afterEach(() => {
    browser.remove();
  });

  ['Motion Graphics/Visual Effects Artist', 'Visual Effects Artist'].forEach((title) => {
    it(`displays the full title "${title}" without changing the inserted path`, async () => {
      browser = document.createElement('da-tag-browser');
      browser.rootTags = [{
        activeTag: 'caas/job-function',
        name: 'motion-graphics-visual-effects-artist',
        title,
      }];
      browser.tagValue = 'path';
      let insertedValue;
      browser.actions = { sendText: (value) => { insertedValue = value; } };
      document.body.append(browser);
      await browser.updateComplete;
      await browser.updateComplete;

      expect(browser.shadowRoot.querySelector('.tag-title').textContent.trim()).to.equal(title);
      const insertButton = browser.shadowRoot.querySelector('.tag-insert');
      expect(insertButton.getAttribute('aria-label')).to.equal(`Insert tag ${title}`);
      insertButton.click();
      expect(insertedValue).to.equal('caas:job-function/motion-graphics-visual-effects-artist');
    });
  });
});

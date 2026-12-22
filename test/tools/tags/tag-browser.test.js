import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';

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

  beforeEach(() => {
    browser = document.createElement('da-tag-browser');
  });

  afterEach(() => {
    browser.remove();
  });

  ['Motion Graphics/Visual Effects Artist', 'Visual Effects Artist'].forEach((title) => {
    it(`displays the full title "${title}" without changing the inserted path`, async () => {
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

  describe('handleBackClick', () => {
    it('removes only the last column and selects its parent tag', () => {
      const root = { name: 'job-function', activeTag: 'caas' };
      const parent = { name: 'artist', activeTag: 'caas/job-function' };
      const sibling = { name: 'designer', activeTag: 'caas/job-function' };
      const child = { name: 'visual-effects', activeTag: 'caas/job-function/artist' };
      browser._tags = [[root], [sibling, parent], [child]];
      browser._activeTag = child;

      browser.handleBackClick();

      expect(browser._tags).to.deep.equal([[root], [sibling, parent]]);
      expect(browser._activeTag).to.equal(parent);
    });

    it('clears the active tag when no parent matches', () => {
      const root = { name: 'product', activeTag: 'caas' };
      const child = { name: 'artist', activeTag: 'caas/job-function' };
      browser._tags = [[root], [child]];
      browser._activeTag = child;

      browser.handleBackClick();

      expect(browser._tags).to.deep.equal([[root]]);
      expect(browser._activeTag).to.deep.equal({});
    });

    it('does nothing when there are no columns', () => {
      const activeTag = { name: 'artist', activeTag: 'caas/job-function' };
      browser._activeTag = activeTag;

      browser.handleBackClick();

      expect(browser._tags).to.deep.equal([]);
      expect(browser._activeTag).to.equal(activeTag);
    });
  });

  describe('handleTagClick', () => {
    it('selects the tag without changing columns when no loader is provided', async () => {
      const tag = { name: 'artist', activeTag: 'caas/job-function' };
      const groups = [[tag]];
      browser._tags = groups;

      await browser.handleTagClick(tag, 0);

      expect(browser._activeTag).to.equal(tag);
      expect(browser._tags).to.equal(groups);
    });

    it('selects the tag immediately and replaces deeper columns with its children', async () => {
      const root = { name: 'job-function', activeTag: 'caas' };
      const tag = { name: 'artist', activeTag: 'caas/job-function' };
      const oldChild = { name: 'old', activeTag: 'caas/job-function/artist' };
      const children = [{ name: 'visual-effects', activeTag: 'caas/job-function/artist' }];
      browser._tags = [[root], [tag], [oldChild], []];
      browser.getTags = sinon.stub().resolves(children);

      const loading = browser.handleTagClick(tag, 1);

      expect(browser._activeTag).to.equal(tag);
      expect(browser.getTags.calledOnceWithExactly(tag)).to.be.true;
      await loading;
      expect(browser._tags).to.deep.equal([[root], [tag], children]);
    });

    [null, []].forEach((children) => {
      it(`preserves columns when the loader returns ${JSON.stringify(children)}`, async () => {
        const tag = { name: 'artist', activeTag: 'caas/job-function' };
        const groups = [[tag], []];
        browser._tags = groups;
        browser.getTags = sinon.stub().resolves(children);

        await browser.handleTagClick(tag, 0);

        expect(browser._activeTag).to.equal(tag);
        expect(browser._tags).to.equal(groups);
        expect(browser.getTags.calledOnceWithExactly(tag)).to.be.true;
      });
    });
  });

  describe('handleSearchInput', () => {
    it('filters titles case-insensitively and restores all tags when cleared', async () => {
      browser.rootTags = [
        { name: 'artist', activeTag: 'caas/job-function', title: 'Motion Graphics/Visual Effects Artist' },
        { name: 'designer', activeTag: 'caas/job-function', title: 'Designer' },
      ];
      document.body.append(browser);
      await browser.updateComplete;
      await browser.updateComplete;
      const input = browser.shadowRoot.querySelector('input');

      input.value = 'vIsUaL';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await browser.updateComplete;

      expect(browser._searchQuery).to.equal('visual');
      const titles = browser.shadowRoot.querySelectorAll('.tag-title');
      expect(titles).to.have.lengthOf(1);
      expect(titles[0].textContent.trim()).to.equal('Motion Graphics/Visual Effects Artist');

      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await browser.updateComplete;

      expect(browser._searchQuery).to.equal('');
      expect(browser.shadowRoot.querySelectorAll('.tag-title')).to.have.lengthOf(2);
    });
  });
});

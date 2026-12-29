export default class HomepageTilesPage {
  constructor(page) {
    this.page = page;
    this.journeyBoard = page.locator('.journey-board:visible');
    this.tiles = page.locator('.journey-board .journey-card');
    this.activeTiles = this.journeyBoard.locator('.journey-card');
    this.recommendedTile = this.journeyBoard.locator('.journey-card.recommended').first();
    this.tileLabel = this.recommendedTile.locator('.foreground p.detail-m');
    this.tileTitle = this.recommendedTile.locator('.foreground h3');
    this.tileDescription = this.recommendedTile.locator('.foreground p.body-s');
  }

  getTab(name) {
    return this.page.getByRole('button', { name, exact: true });
  }

  getTileCta(tile, url) {
    return tile.locator(`a.open-task-link[href^="${url}"]`).first();
  }

  getTileByTitle(title) {
    return this.journeyBoard.locator('.journey-card', { has: this.page.locator('h3', { hasText: title }) }).first();
  }

  getTileToggle(tile) {
    return tile.locator('sp-button.journey-card-toggle');
  }

  async open(path) {
    await this.page.goto(path);
    await this.page.waitForLoadState('domcontentloaded');
  }

  async getColumnCount(tiles) {
    const boxes = await tiles.evaluateAll((els) => els.map((el) => {
      const { top, left } = el.getBoundingClientRect();
      return { top: Math.round(top), left: Math.round(left) };
    }));
    const firstRowTop = Math.min(...boxes.map((b) => b.top));
    return boxes.filter((b) => Math.abs(b.top - firstRowTop) < 5).length;
  }

  async clickCtaInNewTab(cta) {
    const [newTab] = await Promise.all([
      this.page.context().waitForEvent('page'),
      cta.click(),
    ]);
    await newTab.waitForLoadState('domcontentloaded');
    return newTab;
  }
}

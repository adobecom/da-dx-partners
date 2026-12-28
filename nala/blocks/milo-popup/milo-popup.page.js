import SignInPage from '../signin/signin.page.js';

export default class MiloPopupPage {
  constructor(page) {
    this.page = page;
    this.signInPage = new SignInPage(page);
    this.popup = page.locator('.dialog-modal[role="dialog"]');
    this.popupTitle = this.popup.getByRole('heading', { level: 3 }).first();
    this.personalizedTextBlock = this.popup.locator('.text.partner-designation-legal');
    this.popupCloseButton = this.popup.locator('.dialog-close');
    this.profileIconButton = this.signInPage.profileIconButton;
    this.signOutButton = page.getByRole('link', { name: 'Sign Out' });
  }

  getPopupCta(url) {
    return this.popup.locator(`a[href="${url}"]`).first();
  }

  async open(path) {
    await this.page.goto(path);
    await this.page.waitForLoadState('domcontentloaded');
  }

  async signIn(partnerLevel) {
    await this.signInPage.signInButton.waitFor({ state: 'visible', timeout: 30000 });
    await this.signInPage.signInButton.click();
    await this.signInPage.signIn(this.page, partnerLevel);
    await this.page.waitForLoadState('domcontentloaded');
    await this.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
  }

  async closePopup() {
    await this.popupCloseButton.click();
    await this.popup.waitFor({ state: 'hidden', timeout: 10000 });
  }

  async reload() {
    await this.page.reload({ waitUntil: 'domcontentloaded' });
  }

  async signOut() {
    await this.profileIconButton.waitFor({ state: 'visible', timeout: 30000 });
    await this.profileIconButton.click();
    await this.signOutButton.waitFor({ state: 'visible', timeout: 10000 });
    await this.signOutButton.click();
    await this.signInPage.signInButton.waitFor({ state: 'visible', timeout: 30000 });
    await this.page.waitForLoadState('networkidle').catch(() => {});
  }

  async clearSessionAndOpen(path) {
    await this.page.context().clearCookies();
    await this.open(path);
  }

  async clickCtaInNewTab(url) {
    const [newTab] = await Promise.all([
      this.page.context().waitForEvent('page'),
      this.getPopupCta(url).click(),
    ]);
    await newTab.waitForLoadState('domcontentloaded');
    return newTab;
  }
}

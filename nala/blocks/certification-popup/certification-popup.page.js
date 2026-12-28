export default class CertificationPopupPage {
  constructor(page) {
    this.page = page;
    this.popup = page.locator('#certification-popup-modal[role="dialog"]');
    this.popupCloseButton = this.popup.locator('.dialog-close');
  }

  static getExpirationDate(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toLocaleDateString('en-GB');
  }

  async overrideCredentials(expirationInDays) {
    const expirationDate = CertificationPopupPage.getExpirationDate(expirationInDays);

    await this.page.route('**/v1/dxp/contact/credentials**', async (route) => {
      const response = await route.fetch();
      const json = await response.json();

      const [firstCredential] = json.credentials ?? [];
      if (!firstCredential) {
        throw new Error('No credentials returned for this user, nothing to override');
      }

      json.credentials = [
        {
          ...firstCredential,
          active: true,
          expirationDate,
        },
      ];
      json.totalResults = 1;

      await route.fulfill({ response, json });
    });
  }

  async reloadAndWaitForCredentials() {
    const credentialsResponse = this.page.waitForResponse(
      (res) => res.url().includes('/v1/dxp/contact/credentials'),
      { timeout: 30000 },
    );
    await this.page.reload({ waitUntil: 'domcontentloaded' });
    await credentialsResponse;
  }

  getRenewCta(renewUrl) {
    return this.popup.locator(`a[href^="${renewUrl}"]`);
  }

  async closePopup() {
    await this.popupCloseButton.click();
    await this.popup.waitFor({ state: 'hidden', timeout: 10000 });
  }
}

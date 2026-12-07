import { CERTIFICATION_POPUP, isMember, PARTNER_AGREEMENT_POPUP, PORTAL_MESSAGING_POPUP } from './utils.js';

export default async function showNextPopup(miloLibs, imsClientId, nextPopup = '') {
  if (!isMember()) {
    return;
  }
  let partnerAgreementDisplayed = false;
  if (!nextPopup || nextPopup === PARTNER_AGREEMENT_POPUP) {
    const { partnerAgreement } = await import('./partnerAgreement.js');
    partnerAgreementDisplayed = await partnerAgreement(miloLibs);
  }
  let portalMessagingOpen = false;
  if (!nextPopup || nextPopup === PORTAL_MESSAGING_POPUP) {
    const { portalMessaging } = await import('./portalMessaging.js');
    portalMessagingOpen = await portalMessaging(miloLibs, partnerAgreementDisplayed);
  }
  if (!nextPopup || nextPopup === CERTIFICATION_POPUP) {
    const { certificationExpiresPopup } = await import('./certificationExpiresPopup.js');
    await certificationExpiresPopup(
      miloLibs,
      portalMessagingOpen,
      partnerAgreementDisplayed,
      imsClientId,
    );
  }
}

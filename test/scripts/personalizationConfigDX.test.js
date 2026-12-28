import { expect } from '@esm-bundle/chai';
import {
  PERSONALIZATION_PLACEHOLDERS,
  PERSONALIZATION_CONDITIONS,
  PROFILE_PERSONALIZATION_ACTIONS,
} from '../../eds/scripts/personalizationConfigDX.js';
import {
  DX_ACCOUNT_NAME_CONDITION_PREFIX,
  DX_ACCOUNT_NAME_MAPPING,
} from '../../eds/blocks/utils/dxConstants.js';
import {
  PAB_SEGMENTS,
  matchesPabConditions,
} from '../../eds/scripts/utils.js';

describe('personalizationConfigDX', () => {
  it('defines the supported placeholder selectors', () => {
    expect(PERSONALIZATION_PLACEHOLDERS.firstName).to.contain('$firstName');
    expect(PERSONALIZATION_PLACEHOLDERS.profileImage).to.contain('$profileImage');
  });

  it('defines personalization conditions and profile actions', () => {
    expect(PERSONALIZATION_CONDITIONS).to.have.property('partner-member');
    expect(PERSONALIZATION_CONDITIONS).to.have.property('partner-adobe-account');
    expect(PROFILE_PERSONALIZATION_ACTIONS).to.have.property('partner-primary');
    expect(PROFILE_PERSONALIZATION_ACTIONS).to.have.property('partner-sales-access');
  });

  it('defines a condition for each account name mapping key', () => {
    Object.keys(DX_ACCOUNT_NAME_MAPPING).forEach((key) => {
      expect(PERSONALIZATION_CONDITIONS).to.have.property(`${DX_ACCOUNT_NAME_CONDITION_PREFIX}${key}`);
    });
  });

  it('defines all 15 fixed PAB workstream segments and one PAB matcher', () => {
    expect(PAB_SEGMENTS).to.have.length(15);
    expect(PERSONALIZATION_CONDITIONS).to.have.property('partner-pab');
  });

  it('does not match PAB segments without workstream or region data', () => {
    document.cookie = 'partner_data=; Path=/; Max-Age=0';
    PAB_SEGMENTS.forEach((segment) => {
      expect(matchesPabConditions([segment])).to.equal(false);
    });
  });

  it('supports parent PAB region OR and child AND matching', () => {
    document.cookie = `partner_data=${encodeURIComponent(JSON.stringify({ DXP: { partnerAdvisoryBoardWorkstream: ['Value - Americas'] } }))}; Path=/`;
    expect(matchesPabConditions(['partner-pab-americas', 'partner-pab-emea'])).to.equal(true);

    document.cookie = `partner_data=${encodeURIComponent(JSON.stringify({ DXP: { partnerAdvisoryBoardWorkstream: ['Partners by Design - EMEA', 'Readiness - EMEA'] } }))}; Path=/`;
    expect(matchesPabConditions([
      'partner-pab-partners-by-design-emea',
      'partner-pab-readiness-emea',
      'partner-pab-readiness-japac',
    ])).to.equal(false);

    document.cookie = `partner_data=${encodeURIComponent(JSON.stringify({ DXP: { partnerAdvisoryBoardWorkstream: ['Partners by Design - EMEA', 'Readiness - EMEA', 'Readiness - JAPAC'] } }))}; Path=/`;
    expect(matchesPabConditions([
      'partner-pab-partners-by-design-emea',
      'partner-pab-readiness-emea',
      'partner-pab-readiness-japac',
    ])).to.equal(true);

    document.cookie = 'partner_data=; Path=/; Max-Age=0';
  });

  it('matches one PAB workstream and all matching PAB workstreams', () => {
    document.cookie = `partner_data=${encodeURIComponent(JSON.stringify({ DXP: { partnerAdvisoryBoardWorkstream: ['Value - Americas'] } }))}; Path=/`;
    expect(matchesPabConditions(['partner-pab-value-americas'])).to.equal(true);
    expect(matchesPabConditions(['partner-pab-readiness-americas'])).to.equal(false);

    document.cookie = `partner_data=${encodeURIComponent(JSON.stringify({ DXP: { partnerAdvisoryBoardWorkstream: ['Value - Americas', 'Partners by Design - Americas', 'Readiness - Americas'] } }))}; Path=/`;
    expect(matchesPabConditions(['partner-pab-value-americas'])).to.equal(true);
    expect(matchesPabConditions(['partner-pab-partners-by-design-americas'])).to.equal(true);
    expect(matchesPabConditions(['partner-pab-readiness-americas'])).to.equal(true);
    expect(matchesPabConditions(['partner-pab-economics-americas'])).to.equal(false);
    expect(matchesPabConditions([
      'partner-pab-value-americas',
      'partner-pab-partners-by-design-americas',
      'partner-pab-readiness-americas',
    ])).to.equal(true);

    document.cookie = 'partner_data=; Path=/; Max-Age=0';
  });
});

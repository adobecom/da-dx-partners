import { getJourneyPathForSegment, JOURNEY_PATHS } from './utils.js';
import {
  getLibs,
  getPartnerCookieValue,
  partnerCookieContainsValue,
} from '../../scripts/utils.js';
import { DX_ACCESS_TYPE, DX_PROGRAM_TYPE } from '../utils/dxConstants.js';
import JourneyCards from './JourneyCards.js';
import { populateLocalizedTextFromListItems } from '../utils/utils.js';

function declareJourneyCards() {
  if (customElements.get('journey-cards')) return;
  customElements.define('journey-cards', JourneyCards);
}

export function getTilesSegment() {
  const isAdmin = partnerCookieContainsValue('accesstype', DX_ACCESS_TYPE.ADMIN);
  const partnerLevel = getPartnerCookieValue('level', DX_PROGRAM_TYPE);
  const programType = getPartnerCookieValue('primarybusiness', DX_PROGRAM_TYPE);
  if (!partnerLevel || (partnerLevel !== 'community' && !programType)) {
    return null;
  }
  return `${isAdmin ? 'admin' : 'user'}-${partnerLevel === 'community' ? 'community' : programType}`;
}

export default async function init(el, deps = {}) {
  performance.mark('journey-cards:start');
  const localizedText = {
    '{{to-do}}': 'To do',
    '{{completed}}': 'Completed',
    '{{suggested-next}}': 'Suggested next',
    '{{open}}': 'Open',
    '{{mark-complete}}': 'Mark complete',
    '{{mark-seen}}': 'Seen',
    '{{undo}}': 'Undo',
    '{{revisit-task}}': 'Revisit task',
    '{{loading-cards}}': 'Preparing your journey...',
    '{{refreshing-cards}}': 'Refreshing your journey...',
    '{{refresh-cards}}': 'Refresh to continue',
    '{{cards-load-error-title}}': 'Let’s refresh your journey',
    '{{cards-load-error}}': "We couldn't confirm your latest journey state.",
  };

  // eslint-disable-next-line max-len
  // we do not use localizationPromises since we dont have placeholder values and it would fall back to lower cased key
  // so keep it as is for now and if localization needed include it in block deps promises
  populateLocalizedTextFromListItems(el, localizedText);
  const miloLibs = getLibs();
  await Promise.all([
    import(`${miloLibs}/features/spectrum-web-components/dist/theme.js`),
    import(`${miloLibs}/features/spectrum-web-components/dist/button.js`),
    import(`${miloLibs}/features/spectrum-web-components/dist/button-group.js`),
  ]);
  const blockData = { localizedText };
  const app = document.createElement('journey-cards');
  app.className = 'journey-board-block';

  try {
    const { segment = getTilesSegment() } = deps;

    declareJourneyCards();
    app.segment = segment;
    app.segmentTotalCards = getJourneyPathForSegment(segment, JOURNEY_PATHS)?.length;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Unable to render journey cards:', error);
    el.remove();
  }

  app.blockData = blockData;
  el.replaceWith(app);
  performance.mark('journey-cards:end');
  performance.measure('journey-cards block', 'journey-cards:start', 'journey-cards:end');
  return app;
}

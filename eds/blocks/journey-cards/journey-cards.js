import {
  getCompletedJourneyCardIds,
  getCurrentJourneyCompletedCards,
  getCurrentJourneyToDoCards,
  getJourneyPathForSegment,
  JOURNEY_PATHS,
  normalizeJourneyCardIds,
} from './utils.js';
import {
  getLibs,
  getPartnerCookieValue,
  getPartnerUserState,
  partnerCookieContainsValue,
} from '../../scripts/utils.js';
import { DX_ACCESS_TYPE, DX_PROGRAM_TYPE } from '../utils/dxConstants.js';
import JourneyCards from './JourneyCards.js';
import { populateLocalizedTextFromListItems } from '../utils/utils.js';
import { refreshPartnerUserState, updateDxpState } from '../../scripts/partnerStateUtils.js';

const miloLibs = getLibs();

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

export async function handleUserAction(cardId, action, deps = {}) {
  const { updateState = updateDxpState } = deps;

  const stateUpdates = { cards: [cardId] };
  const actionType = action === 'complete' ? 'cardCompleted' : 'cardUndo';
  try {
    const result = await updateState(actionType, stateUpdates);
    if (!result?.success) return false;
  } catch (error) {
    return false;
  }
  return true;
}

function calculateCardData({ segment, getCompletedCardIds, getVisibleCards }) {
  const completedCardSet = new Set(normalizeJourneyCardIds(getCompletedCardIds()));
  const todoCards = getVisibleCards({ segment, completedCardIds: completedCardSet });
  const completedCards = getCurrentJourneyCompletedCards({
    segment,
    completedCardIds: completedCardSet,
  });
  return { todoCards, completedCards };
}

async function refreshCardData(options) {
  const result = await options.refreshState();
  if (!result?.success) {
    throw result?.error || new Error(result?.errorText || 'Unable to refresh partner user state');
  }
  return calculateCardData(options);
}

export default async function init(el, deps = {}) {
  performance.mark('journey-cards:start');
  const localizedText = {
    '{{to-do}}': 'To do',
    '{{completed}}': 'Completed',
    '{{suggested-next}}': 'Suggested next',
    '{{open}}': 'Open',
    '{{mark-complete}}': 'Mark complete',
    '{{undo}}': 'Undo',
    '{{revisit-task}}': 'Revisit task',
    '{{loading-cards}}': 'Loading cards',
    '{{refreshing-cards}}': 'Refreshing cards',
    '{{refresh-cards}}': 'Refresh to continue',
    '{{cards-load-error}}': "We couldn't confirm your latest card state.",
  };

  // eslint-disable-next-line max-len
  // we do not use localizationPromises since we dont have placeholder values and it would fall back to lower cased key
  // so keep it as is for now and if localization needed include it in block deps promises
  populateLocalizedTextFromListItems(el, localizedText);
  const { loadStyle } = await import(`${miloLibs}/utils/utils.js`);
  const blockDeps = await Promise.all([
    import(`${miloLibs}/features/spectrum-web-components/dist/theme.js`),
    import(`${miloLibs}/features/spectrum-web-components/dist/button.js`),
    import(`${miloLibs}/features/spectrum-web-components/dist/button-group.js`),
    loadStyle('/eds/components/LoadingSpinner.css'),
  ]);
  const blockData = { localizedText };
  const app = document.createElement('journey-cards');
  app.className = 'journey-board-block';

  try {
    const {
      segment = getTilesSegment(),
      getCompletedCardIds = getCompletedJourneyCardIds,
      getVisibleCards = getCurrentJourneyToDoCards,
      refreshState = refreshPartnerUserState,
    } = deps;
    const cardDataOptions = { segment, getCompletedCardIds, getVisibleCards, refreshState };

    declareJourneyCards();
    app.segment = segment;
    app.segmentTotalCards = getJourneyPathForSegment(segment, JOURNEY_PATHS)?.length;
    app.actionHandler = handleUserAction;
    app.refreshHandler = () => refreshCardData(cardDataOptions);
    if (getPartnerUserState()) {
      try {
        const { todoCards, completedCards } = calculateCardData(cardDataOptions);
        app.toDoCards = todoCards;
        app.completedCards = completedCards;
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('Unable to render cached journey cards:', error);
      }
    }
    app.cardDataPromise = refreshCardData(cardDataOptions);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Unable to render journey cards:', error);
    el.remove();
  }

  app.blockData = blockData;
  el.replaceWith(app);
  await blockDeps;
  performance.mark('journey-cards:end');
  performance.measure('journey-cards block', 'journey-cards:start', 'journey-cards:end');
  return app;
}

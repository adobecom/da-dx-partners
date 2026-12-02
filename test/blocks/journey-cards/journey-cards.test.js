import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setLibs } from '../../../eds/scripts/utils.js';
import {
  getCompletedJourneyCardIds,
  getCurrentJourneyCompletedCards,
  getCurrentJourneyToDoCards,
  normalizeJourneyCardIds,
} from '../../../eds/blocks/journey-cards/utils.js';

// tiles.js (via JourneyCards.js) resolves miloLibs-relative imports at module
// load time, so setLibs must run before the static import below executes.
const miloLibs = setLibs('/libs');
const { setConfig } = await import(`${miloLibs}/utils/utils.js`);
setConfig({ locales: { '': { ietf: 'en-US' } }, miloLibs });
const {
  getTilesSegment,
  handleUserAction,
  default: init,
} = await import('../../../eds/blocks/journey-cards/journey-cards.js');

describe('tiles block logic', () => {
  let originalIms;
  let originalImsReady;

  beforeEach(() => {
    originalIms = window.adobeIMS;
    originalImsReady = window.dxpImsReady;
    document.cookie = 'partner_data=; Path=/; Max-Age=0;';
    document.cookie = 'partner_info=; Path=/; Max-Age=0;';
    document.cookie = 'partner_user_state=; Path=/; Max-Age=0;';
    document.body.innerHTML = '';
  });

  afterEach(() => {
    sinon.restore();
    window.adobeIMS = originalIms;
    window.dxpImsReady = originalImsReady;
  });

  it('validates completed journey card ids from partner user state', () => {
    expect(() => getCompletedJourneyCardIds({ completedCards: '1' })).to.throw('Invalid partner_user_state.completedCards');
    expect(() => normalizeJourneyCardIds([1, '2', 2])).to.throw('Journey card ids must be numbers');
  });

  it('returns only the visible journey cards for the current path', () => {
    const cards = getCurrentJourneyToDoCards({
      segment: 'demo',
      completedCardIds: new Set([1]),
      maxCards: 9,
      paths: { demo: [{ id: 1, condition: null }, { id: 2, condition: null }, { id: 3, condition: null }] },
      cardDetails: {
        1: { id: 1 },
        2: { id: 2 },
        3: { id: 3 },
      },
    });

    expect(cards.map((card) => Number(card.id))).to.deep.equal([2, 3]);
  });

  it('returns an empty array when there is no path for the segment', () => {
    const cards = getCurrentJourneyCompletedCards({
      segment: 'unknown-segment',
      completedCardIds: [1],
      paths: {},
      cardDetails: {},
    });

    expect(cards).to.deep.equal([]);
  });

  it('returns completed card details that exist in the segment path', () => {
    const cards = getCurrentJourneyCompletedCards({
      segment: 'demo',
      completedCardIds: [1, 2],
      paths: { demo: [{ id: 1, condition: null }, { id: 2, condition: null }] },
      cardDetails: {
        1: { id: 1, title: 'First' },
        2: { id: 2, title: 'Second' },
      },
    });

    expect(cards).to.deep.equal([
      { id: 1, title: 'First' },
      { id: 2, title: 'Second' },
    ]);
  });

  it('flags cards as neverCompletesCard when the path marks them as neverCompletes', () => {
    const cardData = { id: 4, title: 'Evergreen' };
    const cards = getCurrentJourneyCompletedCards({
      segment: 'demo',
      completedCardIds: [4],
      paths: { demo: [{ id: 4, condition: null, neverCompletes: true }] },
      cardDetails: { 4: cardData },
    });

    expect(cards).to.deep.equal([{ id: 4, title: 'Evergreen', neverCompletesCard: true }]);
  });

  it('skips completed card ids that are not part of the segment path', () => {
    const cards = getCurrentJourneyCompletedCards({
      segment: 'demo',
      completedCardIds: [1, 99],
      paths: { demo: [{ id: 1, condition: null }] },
      cardDetails: {
        1: { id: 1, title: 'First' },
        99: { id: 99, title: 'Not in path' },
      },
    });

    expect(cards).to.deep.equal([{ id: 1, title: 'First' }]);
  });

  it('builds the correct segment from partner cookies', () => {
    document.cookie = `partner_data=${encodeURIComponent(JSON.stringify({ DXP: { level: 'gold', primarybusiness: 'dxp', accesstype: 'user' } }))}; Path=/`;
    expect(getTilesSegment()).to.equal('user-dxp');
  });

  it('submits card state updates with a numeric card id and creates firstAction when needed', async () => {
    const updateState = sinon.stub().resolves({ success: true });
    const result = await handleUserAction(7, 'complete', {
      hasFirstAction: () => false,
      updateState,
    });

    expect(result).to.be.true;
    expect(updateState.calledOnce).to.be.true;
    expect(updateState.firstCall.args[0]).equals('cardCompleted');
    expect(updateState.firstCall.args[1].cards[0]).equals(7);
  });

  it('renders the journey-cards component with the computed visible cards', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    const emptyApp = await init(host, {
      segment: 'user-dxp',
      getCompletedCardIds: () => [],
      getVisibleCards: () => [],
      refreshState: sinon.stub().resolves({ success: true }),
    });
    expect(host.isConnected).to.be.false;
    await emptyApp.cardDataPromise;
    await emptyApp.updateComplete;
    await Promise.resolve();
    expect(emptyApp.isConnected).to.be.false;

    const nextHost = document.createElement('div');
    document.body.appendChild(nextHost);
    const app = await init(nextHost, {
      segment: 'user-dxp',
      getCompletedCardIds: () => [],
      getVisibleCards: () => [{ id: 2, title: 'Visible card', description: 'Example' }],
      refreshState: sinon.stub().resolves({ success: true }),
    });
    expect(nextHost.isConnected).to.be.false;

    await app.cardDataPromise;
    await Promise.resolve();
    await app.updateComplete;
    expect(app).to.exist;
    expect(app.toDoCards).to.deep.equal([{ id: 2, title: 'Visible card', description: 'Example' }]);
    expect(app.actionHandler).to.equal(handleUserAction);
    await app.updateComplete;
    expect(app.querySelector('.journey-card')).to.exist;
  });

  it('shows cached cards before IMS readiness and replaces them after the user-state refresh', async () => {
    window.dxpImsReady = false;
    window.adobeIMS = { getAccessToken: () => ({ token: 'test-ims-token' }) };
    document.cookie = 'partner_user_state={"DXP":{"completedCards":[]}}; Path=/';
    const originalFetch = window.fetch;
    const stateFetch = sinon.stub().callsFake(async () => {
      document.cookie = 'partner_user_state={"DXP":{"completedCards":[1]}}; Path=/';
      return new Response(JSON.stringify('User state refreshed'), { status: 200 });
    });
    sinon.stub(window, 'fetch').callsFake((resource, options) => (
      String(resource).includes('/api/v1/web/dx-partners-runtime/dxp-state-management')
        ? stateFetch(resource, options)
        : originalFetch.call(window, resource, options)
    ));
    const getCompletedCardIds = sinon.spy(getCompletedJourneyCardIds);
    const getVisibleCards = sinon.spy(getCurrentJourneyToDoCards);
    const host = document.createElement('div');
    document.body.append(host);

    await init(host, { segment: 'user-solution', getCompletedCardIds, getVisibleCards });
    const app = document.querySelector('journey-cards');
    await app.updateComplete;

    expect(app.querySelector('loading-spinner')).to.exist;
    expect(stateFetch.called).to.be.false;
    expect(getCompletedCardIds.calledOnce).to.be.true;
    expect(getVisibleCards.calledOnce).to.be.true;
    expect(app.toDoCards.some((card) => card.id === 1)).to.be.true;
    expect(app.querySelector('.journey-board-content').inert).to.be.true;

    window.dxpImsReady = true;
    window.dispatchEvent(new Event('dxpImsReady'));
    const data = await app.cardDataPromise;
    await Promise.resolve();
    await app.updateComplete;

    expect(stateFetch.calledOnce).to.be.true;
    expect(JSON.parse(stateFetch.firstCall.args[1].body).action).to.equal('refreshPartnerUserState');
    expect(stateFetch.firstCall.args[1].headers.Authorization).to.equal('test-ims-token');
    expect([...getVisibleCards.secondCall.args[0].completedCardIds]).to.deep.equal([1]);
    expect(data.completedCards.map((card) => card.id)).to.deep.equal([1]);
    expect(data.todoCards.some((card) => card.id === 1)).to.be.false;
    expect(data.todoCards.some((card) => card.id === 2)).to.be.true;
    expect(app.querySelector('loading-spinner')).to.equal(null);
    expect(app.querySelector('.journey-card')).to.exist;
    expect(app.querySelector('.journey-board-content').inert).to.be.false;
  });

  it('shows an error and does not calculate cards from stale state after a rejected refresh', async () => {
    const errorLog = sinon.stub(console, 'error');
    const getCompletedCardIds = sinon.stub().returns([]);
    const getVisibleCards = sinon.stub().returns([]);
    const host = document.createElement('div');
    document.body.append(host);

    await init(host, {
      segment: 'user-solution',
      refreshState: sinon.stub().resolves({ success: false, status: 400, errorText: 'Rejected' }),
      getCompletedCardIds,
      getVisibleCards,
    });
    const app = document.querySelector('journey-cards');
    await app.cardDataPromise.catch(() => {});
    await Promise.resolve();
    await app.updateComplete;

    expect(getCompletedCardIds.called).to.be.false;
    expect(getVisibleCards.called).to.be.false;
    expect(errorLog.calledOnce).to.be.true;
    expect(app.querySelector('[role="alert"]')).to.exist;
    expect(app.querySelector('loading-spinner')).to.equal(null);
  });

  it('recalculates from refreshed cookies when Refresh to continue is clicked', async () => {
    sinon.stub(console, 'error');
    document.cookie = 'partner_user_state={"DXP":{"completedCards":[]}}; Path=/';
    const refreshState = sinon.stub();
    refreshState.onFirstCall().resolves({ success: false, status: 503 });
    refreshState.onSecondCall().callsFake(async () => {
      document.cookie = 'partner_user_state={"DXP":{"completedCards":[1]}}; Path=/';
      return { success: true };
    });
    const host = document.createElement('div');
    document.body.append(host);

    await init(host, { segment: 'user-solution', refreshState });
    const app = document.querySelector('journey-cards');
    await app.cardDataPromise.catch(() => {});
    await Promise.resolve();
    await app.updateComplete;
    expect(app.toDoCards.some((card) => card.id === 1)).to.be.true;
    expect(app.querySelector('.journey-board-content').inert).to.be.true;

    app.querySelector('.journey-board-refresh').click();
    await Promise.resolve();
    await app.cardDataPromise;
    await Promise.resolve();
    await app.updateComplete;

    expect(refreshState.calledTwice).to.be.true;
    expect(app.completedCards.map((card) => card.id)).to.deep.equal([1]);
    expect(app.toDoCards.some((card) => card.id === 1)).to.be.false;
    expect(app.querySelector('.journey-board-overlay')).to.equal(null);
    expect(app.querySelector('.journey-board-content').inert).to.be.false;
  });
});

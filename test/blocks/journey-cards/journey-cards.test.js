import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setLibs } from '../../../eds/scripts/utils.js';
import {
  getCompletedJourneyCardIds,
  getCurrentJourneyCompletedCards,
  getCurrentJourneyToDoCards,
  calculateCardData,
  normalizeJourneyCardIds,
} from '../../../eds/blocks/journey-cards/utils.js';

// tiles.js (via JourneyCards.js) resolves miloLibs-relative imports at module
// load time, so setLibs must run before the static import below executes.
const miloLibs = setLibs('/libs');
const { setConfig } = await import(`${miloLibs}/utils/utils.js`);
setConfig({ locales: { '': { ietf: 'en-US' } }, miloLibs });
const {
  getTilesSegment,
  default: init,
} = await import('../../../eds/blocks/journey-cards/journey-cards.js');
const { default: JourneyCards } = await import('../../../eds/blocks/journey-cards/JourneyCards.js');

describe('tiles block logic', () => {
  beforeEach(() => {
    document.cookie = 'partner_data=; Path=/; Max-Age=0;';
    document.cookie = 'partner_info=; Path=/; Max-Age=0;';
    document.cookie = 'partner_user_state=; Path=/; Max-Age=0;';
    document.body.innerHTML = '';
  });

  afterEach(() => {
    sinon.restore();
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

  it('promotes card 35 after card 32 is completed and preserves journey order', () => {
    const cards = getCurrentJourneyToDoCards({
      segment: 'user-technology',
      completedCardIds: new Set([1, 3, 2, 15, 58, 28, 29, 31, 32]),
    });

    expect(cards.map((card) => card.id)).to.deep.equal([6, 8, 18, 23, 13, 20, 35, 33, 59]);
    expect(cards.find((card) => card.id === 35).optional).to.be.false;
  });

  it('includes optional card 35 ahead of a later unstarted journey', () => {
    const cards = getCurrentJourneyToDoCards({
      segment: 'user-technology',
      completedCardIds: new Set([1, 3, 2, 15, 58, 28, 29, 31]),
    });

    expect(cards.map((card) => card.id)).to.deep.equal([6, 8, 18, 23, 13, 20, 32, 35, 59]);
    expect(cards.find((card) => card.id === 35).optional).to.be.true;
  });

  [
    { completed: [1], expected: [2, 3], optional: [3, 4] },
    { completed: [1], maxCards: 3, expected: [2, 3, 4], optional: [3, 4] },
    { completed: [1, 2], expected: [3, 4], optional: [4] },
    { completed: [1, 2, 3], expected: [4, 5], optional: [] },
    { completed: [1, 3], expected: [2, 4], optional: [4] },
  ].forEach(({ completed, expected, optional, maxCards = 2 }) => {
    it(`selects ${maxCards} cards ahead of later unstarted journeys with completed cards ${completed}`, () => {
      const options = {
        segment: 'demo',
        completedCardIds: new Set(completed),
        paths: {
          demo: [
            { id: 1, condition: null },
            { id: 2, condition: '1' },
            { id: 3, condition: '1' },
            { id: 4, condition: '1' },
            { id: 5, condition: null },
          ],
        },
        cardDetails: {
          1: { id: 1 },
          2: { id: 2 },
          3: { id: 3 },
          4: { id: 4 },
          5: { id: 5 },
        },
      };
      const cards = getCurrentJourneyToDoCards({ ...options, maxCards });
      expect(cards.map((card) => card.id)).to.deep.equal(expected);

      const allEligibleCards = getCurrentJourneyToDoCards(options);
      expect(allEligibleCards.filter((card) => card.optional).map((card) => card.id))
        .to.deep.equal(optional);
    });
  });

  [
    { completed: [1], expected: [2, 3] },
    { completed: [1, 4], expected: [2, 5] },
    { completed: [1, 4, 5], expected: [2, 6] },
    { completed: [1, 5], expected: [2, 4] },
  ].forEach(({ completed, expected }) => {
    it(`protects started journeys from optional replacements with completed cards ${completed}`, () => {
      const cards = getCurrentJourneyToDoCards({
        segment: 'demo',
        completedCardIds: new Set(completed),
        maxCards: 2,
        paths: {
          demo: [
            { id: 1, condition: null },
            { id: 2, condition: '1' },
            { id: 3, condition: '1' },
            { id: 4, condition: null },
            { id: 5, condition: '4' },
            { id: 6, condition: '5' },
          ],
        },
        cardDetails: {
          1: { id: 1 },
          2: { id: 2 },
          3: { id: 3 },
          4: { id: 4 },
          5: { id: 5 },
          6: { id: 6 },
        },
      });
      expect(cards.map((card) => card.id)).to.deep.equal(expected);
    });
  });

  it('does not replace an earlier unstarted journey with a later optional branch', () => {
    const cards = getCurrentJourneyToDoCards({
      segment: 'demo',
      completedCardIds: new Set([1]),
      maxCards: 2,
      paths: {
        demo: [
          { id: 4, condition: null },
          { id: 1, condition: null },
          { id: 2, condition: '1' },
          { id: 3, condition: '1' },
        ],
      },
      cardDetails: {
        1: { id: 1 },
        2: { id: 2 },
        3: { id: 3 },
        4: { id: 4 },
      },
    });
    expect(cards.map((card) => card.id)).to.deep.equal([4, 2]);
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

  it('renders the journey-cards component with the computed visible cards', async () => {
    sinon.stub(JourneyCards.prototype, 'refreshState').resolves({ success: true });
    const calculate = sinon.stub(JourneyCards.prototype, 'calculateCardData');
    calculate.onFirstCall().returns({ todoCards: [], completedCards: [] });
    calculate.onSecondCall().returns({
      todoCards: [{ id: 2, title: 'Visible card', description: 'Example' }],
      completedCards: [],
    });
    const host = document.createElement('div');
    document.body.appendChild(host);

    const emptyApp = await init(host, { segment: 'user-dxp' });
    expect(host.isConnected).to.be.false;
    await emptyApp.refreshPromise;
    await emptyApp.updateComplete;
    await Promise.resolve();
    expect(emptyApp.isConnected).to.be.false;

    const nextHost = document.createElement('div');
    document.body.appendChild(nextHost);
    const app = await init(nextHost, { segment: 'user-dxp' });
    expect(nextHost.isConnected).to.be.false;

    await app.refreshPromise;
    await Promise.resolve();
    await app.updateComplete;
    expect(app).to.exist;
    expect(app.toDoCards).to.deep.equal([{ id: 2, title: 'Visible card', description: 'Example' }]);
    expect(app.handleUserAction).to.be.a('function');
    await app.updateComplete;
    expect(app.querySelector('.journey-card')).to.exist;
  });

  it('calculates initial cards from the existing cookie without refreshing state', async () => {
    document.cookie = 'partner_user_state={"DXP":{"completedCards":[1]}}; Path=/';
    const refreshState = sinon.stub(JourneyCards.prototype, 'refreshState');
    const calculate = sinon.spy(JourneyCards.prototype, 'calculateCardData');
    const host = document.createElement('div');
    document.body.append(host);

    const app = await init(host, { segment: 'user-solution' });
    await app.refreshPromise;
    await Promise.resolve();
    await app.updateComplete;

    expect(refreshState.called).to.be.false;
    expect(calculate.calledOnce).to.be.true;
    expect(app.completedCards.map((card) => card.id)).to.deep.equal([1]);
    expect(app.toDoCards.some((card) => card.id === 1)).to.be.false;
    expect(app.toDoCards.some((card) => card.id === 2)).to.be.true;
    expect(app.querySelector('.journey-loader')).to.equal(null);
    expect(app.querySelector('.journey-card')).to.exist;
    expect(app.querySelector('.journey-board-status')).to.equal(null);
  });

  it('shows an error and does not calculate cards from stale state after a rejected refresh', async () => {
    const errorLog = sinon.stub(console, 'error');
    document.cookie = 'partner_user_state={"DXP":{"completedCards":[1]}}; Path=/';
    sinon.stub(JourneyCards.prototype, 'refreshState')
      .resolves({ success: false, status: 400, errorText: 'Rejected' });
    const calculate = sinon.spy(JourneyCards.prototype, 'calculateCardData');
    const host = document.createElement('div');
    document.body.append(host);

    const app = await init(host, { segment: 'user-solution' });
    await app.refreshPromise;
    calculate.resetHistory();
    await app.refreshCards();
    await Promise.resolve();
    await app.updateComplete;

    expect(calculate.called).to.be.false;
    expect(errorLog.calledOnce).to.be.true;
    expect(app.querySelector('[role="alert"]')).to.exist;
    expect(app.querySelector('.journey-loader')).to.equal(null);
    expect(app.querySelector('.journey-board')).to.equal(null);
    expect(app.querySelector('.journey-tabs')).to.equal(null);
  });

  it('reconciles buttons from refreshed cookies without replacing the original cards', async () => {
    sinon.stub(console, 'error');
    document.cookie = 'partner_user_state={"DXP":{"completedCards":[]}}; Path=/';
    const refreshState = sinon.stub(JourneyCards.prototype, 'refreshState');
    refreshState.callsFake(async () => {
      document.cookie = 'partner_user_state={"DXP":{"completedCards":[1]}}; Path=/';
      return { success: true };
    });
    const host = document.createElement('div');
    document.body.append(host);

    const app = await init(host, { segment: 'user-solution' });
    await app.refreshPromise;
    await Promise.resolve();
    await app.updateComplete;
    expect(refreshState.called).to.be.false;
    const originalCards = app.toDoCards;
    const originalCompletedCards = app.completedCards;
    app.handleUserAction = sinon.stub().resolves(false);
    app.querySelector('.journey-card-toggle').click();
    await new Promise((resolve) => { setTimeout(resolve); });
    await app.updateComplete;
    expect(app.querySelector('.journey-board')).to.equal(null);
    expect(app.querySelector('.journey-tabs')).to.equal(null);

    app.querySelector('.journey-board-refresh').click();
    await Promise.resolve();
    await app.refreshPromise;
    await Promise.resolve();
    await app.updateComplete;

    expect(refreshState.calledOnce).to.be.true;
    expect(app.completedCards).to.equal(originalCompletedCards);
    expect(app.toDoCards).to.equal(originalCards);
    expect(app.toDoCards.some((card) => card.id === 1)).to.be.true;
    expect(app.cardStates.get(1)).to.include({ action: 'undo', disabled: false });
    expect(app.querySelector('.journey-card-toggle').textContent).to.contain('Undo');
    expect(app.analyticsCompletedCardCount).to.equal(1);
    expect(app.querySelector('.journey-board-status')).to.equal(null);
    expect(app.querySelector('.journey-board')).to.exist;
    expect(app.querySelector('.journey-tabs')).to.exist;
  });

  it('calculates both lists from the current state cookie', () => {
    document.cookie = 'partner_user_state={"DXP":{"completedCards":[1]}}; Path=/';
    const data = calculateCardData('user-solution');
    expect(data.completedCards.map((card) => card.id)).to.deep.equal([1]);
    expect(data.todoCards.some((card) => card.id === 1)).to.be.false;
  });
});

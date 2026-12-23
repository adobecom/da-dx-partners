import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setLibs } from '../../../eds/scripts/utils.js';

const miloLibs = setLibs('/libs');
const { setConfig } = await import(`${miloLibs}/utils/utils.js`);
setConfig({ locales: { '': { ietf: 'en-US' } }, miloLibs });
await Promise.all([
  import(`${miloLibs}/features/spectrum-web-components/dist/theme.js`),
  import(`${miloLibs}/features/spectrum-web-components/dist/button.js`),
  import(`${miloLibs}/features/spectrum-web-components/dist/button-group.js`),
]);
const { default: JourneyCards } = await import('../../../eds/blocks/journey-cards/JourneyCards.js');

function declareJourneyCards() {
  if (customElements.get('journey-cards')) return;
  customElements.define('journey-cards', JourneyCards);
}
declareJourneyCards();

const localizedText = {
  '{{to-do}}': 'To do',
  '{{completed}}': 'Completed',
  '{{suggested-next}}': 'Suggested next',
  '{{open}}': 'Open',
  '{{mark-as-seen}}': 'Mark as seen',
  '{{mark-seen}}': 'Mark seen',
  '{{undo}}': 'Undo',
  '{{revisit-task}}': 'Revisit task',
  '{{cards-load-error-title}}': 'Refresh needed',
  '{{cards-load-error}}': "We couldn't confirm your latest journey state.",
  '{{refresh-cards}}': 'Refresh to continue',
};

function makeInstance({
  toDoCards = [],
  completedCards = [],
  actionHandler = null,
  tab = 0,
  segment,
  initialize = false,
  refreshState = sinon.stub().resolves({ success: true }),
  cardData = { todoCards: toDoCards, completedCards },
} = {}) {
  const el = document.createElement('journey-cards');
  el.blockData = { localizedText };
  el.toDoCards = toDoCards;
  el.completedCards = completedCards;
  if (actionHandler) el.handleUserAction = actionHandler;
  el.tab = tab;
  el.segment = segment;
  el.refreshState = refreshState;
  el.calculateCardData = sinon.stub().returns(cardData);
  if (!initialize) {
    sinon.stub(el, 'firstUpdated');
    el.loading = false;
  }
  document.body.appendChild(el);
  return el;
}

function flushMicrotasks() {
  return new Promise((resolve) => { setTimeout(resolve); });
}

describe('JourneyCards', () => {
  afterEach(() => {
    sinon.restore();
    document.body.innerHTML = '';
  });

  it('keeps existing tabs and cards before and after refreshing without a loader', async () => {
    let resolveCards;
    const refreshState = sinon.stub().returns(new Promise((resolve) => { resolveCards = resolve; }));
    const actionHandler = sinon.stub().resolves(true);
    const el = makeInstance({
      refreshState,
      cardData: {
        todoCards: [{ id: 7, title: 'Loaded card' }],
        completedCards: [{ id: 2, title: 'Completed card' }],
      },
      actionHandler,
      toDoCards: [{ id: 1, title: 'Cached card' }],
    });
    await el.updateComplete;
    const originalCards = el.toDoCards;
    const originalCompletedCards = el.completedCards;
    const cardElement = el.querySelector('.journey-card');
    el.refreshCards();
    await el.updateComplete;

    expect(el.querySelector('.journey-loader')).to.equal(null);
    expect(el.querySelector('.journey-board-status')).to.equal(null);
    expect(el.querySelector('.journey-tabs')).to.exist;
    expect(el.querySelector('.journey-board')).to.exist;
    expect(el.querySelector('.journey-card .heading-m').textContent).to.equal('Cached card');
    expect(el.querySelector('.journey-card-toggle')).to.exist;
    expect(el.querySelector('.open-task-link')).to.exist;
    expect(actionHandler.called).to.be.false;

    resolveCards({ success: true });
    await el.refreshPromise;
    await el.updateComplete;

    expect(el.querySelector('.journey-loader')).to.equal(null);
    expect(el.querySelector('.journey-board-status')).to.equal(null);
    expect(el.querySelector('.journey-card').classList.contains('recommended')).to.be.true;
    expect(el.querySelector('.journey-card .heading-m').textContent).to.equal('Cached card');
    expect(el.querySelector('.journey-card')).to.equal(cardElement);
    expect(el.toDoCards).to.equal(originalCards);
    expect(el.completedCards).to.equal(originalCompletedCards);
    expect(el.calculateCardData.called).to.be.false;
    expect(el.querySelectorAll('.journey-board-tab-btn')[1].textContent).to.contain('0');
    el.querySelector('.journey-card-toggle').click();
    await flushMicrotasks();
    expect(actionHandler.calledOnceWithExactly(1, 'complete')).to.be.true;
  });

  it('renders the error and refresh button instead of tabs and cards when loading fails', async () => {
    const errorLog = sinon.stub(console, 'error');
    const error = new Error('Refresh failed');
    let rejectCards;
    const refreshState = sinon.stub().returns(new Promise((resolve, reject) => {
      rejectCards = reject;
    }));
    const el = makeInstance({
      refreshState,
      toDoCards: [{ id: 1, title: 'Stale card' }],
    });
    el.refreshCards();
    await el.updateComplete;

    rejectCards(error);
    await flushMicrotasks();
    await el.updateComplete;

    expect(el.querySelector('.journey-loader')).to.equal(null);
    expect(el.querySelector('.journey-tabs')).to.equal(null);
    expect(el.querySelector('.journey-board')).to.equal(null);
    expect(el.querySelector('.journey-card')).to.equal(null);
    expect(el.querySelector('[role="alert"] .heading-l').textContent).to.equal('Refresh needed');
    expect(el.querySelector('[role="alert"] .body-s').textContent).to.equal("We couldn't confirm your latest journey state.");
    expect(el.querySelector('.journey-board-refresh').textContent).to.contain('Refresh to continue');
    expect(el.querySelector('.journey-board-refresh').classList.contains('outline')).to.be.true;
    expect(el.querySelector('.journey-board-refresh').classList.contains('fill')).to.be.true;
    expect(errorLog.calledOnceWithExactly('Unable to load journey cards:', error)).to.be.true;
  });

  it('keeps the error panel and disables its refresh button while preventing duplicate refreshes', async () => {
    let resolveRefresh;
    let el;
    const refreshState = sinon.stub().callsFake(() => {
      expect(el.querySelector('.journey-loader')).to.equal(null);
      expect(el.querySelector('[role="alert"]')).to.exist;
      expect(el.querySelector('.journey-board-refresh').disabled).to.be.true;
      expect(el.querySelector('.journey-board-refresh').getAttribute('aria-disabled')).to.equal('true');
      expect(el.loading).to.be.true;
      expect(el.calculateCardData.called).to.be.false;
      return new Promise((resolve) => { resolveRefresh = resolve; });
    });
    el = makeInstance({
      refreshState,
      toDoCards: [{ id: 1, title: 'Original card' }],
      cardData: { todoCards: [{ id: 2, title: 'New card' }], completedCards: [] },
    });
    el.loadError = true;
    await el.updateComplete;
    const refreshButton = el.querySelector('.journey-board-refresh');
    expect(refreshButton.disabled).to.be.false;
    el.refreshCards();
    await el.updateComplete;
    expect(el.querySelector('.journey-board-refresh')).to.equal(refreshButton);
    expect(refreshButton.disabled).to.be.true;
    await flushMicrotasks();
    const pendingRefresh = el.refreshPromise;
    expect(el.refreshCards()).to.equal(pendingRefresh);
    expect(refreshState.calledOnce).to.be.true;

    resolveRefresh({ success: true });
    await pendingRefresh;
    await el.updateComplete;
    expect(el.calculateCardData.called).to.be.false;
    expect(el.querySelector('.journey-card .heading-m').textContent).to.equal('Original card');
    expect(el.querySelector('.journey-board-status')).to.equal(null);
    expect(el.loading).to.be.false;
  });

  it('removes an empty board on initial load without refreshing state', async () => {
    const el = makeInstance({ initialize: true });
    await el.updateComplete;
    await el.refreshPromise;
    expect(el.isConnected).to.be.false;
    expect(el.refreshState.called).to.be.false;
  });

  it('renders cards with title, description and an open task link button', async () => {
    const el = makeInstance({
      toDoCards: [
        { id: 5, title: 'Title', description: 'Description', actionLink: 'https://example.com/task' },
      ],
    });
    await el.updateComplete;

    const card = el.querySelector('.journey-card');
    expect(card).to.exist;
    expect(card.querySelector('.heading-m').textContent).to.equal('Title');
    expect(card.querySelector('p.body-s').textContent).to.equal('Description');

    const link = card.querySelector('.open-task-link');
    expect(link.textContent.trim()).to.contain('Open');
    expect(link.getAttribute('href')).to.equal('https://example.com/task');
    expect(link.getAttribute('target')).to.equal('_blank');
    expect(link.getAttribute('rel')).to.equal('noopener');
  });

  it('marks the first card as recommended on the default tab', async () => {
    const el = makeInstance({
      toDoCards: [
        { id: 1, title: 'First', description: 'd' },
        { id: 2, title: 'Second', description: 'd' },
      ],
    });
    await el.updateComplete;

    const cards = el.querySelectorAll('.journey-card');
    expect(cards[0].classList.contains('recommended')).to.be.true;
    expect(cards[1].classList.contains('recommended')).to.be.false;
    expect(cards[0].querySelector('.detail-m').textContent).to.equal('Suggested next');
  });

  it('does not render a toggle button for completed never-completing cards on the default tab', async () => {
    const el = makeInstance({
      toDoCards: [
        { id: 3, title: 'Evergreen', description: 'd', neverCompletesCard: true, completed: true },
      ],
    });
    await el.updateComplete;

    expect(el.querySelector('.journey-card-toggle')).to.equal(null);
  });

  it('completes a card and flips the toggle to Undo on success', async () => {
    const actionHandler = sinon.stub().resolves(true);
    const el = makeInstance({
      toDoCards: [{ id: 7, title: 'Title', description: 'd' }],
      actionHandler,
    });
    await el.updateComplete;

    const toggle = el.querySelector('.journey-card-toggle');
    expect(toggle.textContent.trim()).to.contain('Mark as seen');

    toggle.click();
    await flushMicrotasks();
    await el.updateComplete;

    expect(actionHandler.calledOnceWithExactly(7, 'complete')).to.be.true;
    expect(toggle.textContent.trim()).to.contain('Undo');
  });

  it('replaces the board with the error panel when the action handler reports failure', async () => {
    const actionHandler = sinon.stub().resolves(false);
    const el = makeInstance({
      toDoCards: [{ id: 8, title: 'Title', description: 'd' }],
      actionHandler,
    });
    await el.updateComplete;

    const toggle = el.querySelector('.journey-card-toggle');
    toggle.click();
    await flushMicrotasks();
    await el.updateComplete;

    expect(toggle.isConnected).to.be.false;
    expect(el.cardStates.get(8).disabled).to.be.false;
    expect(el.querySelector('.journey-board')).to.equal(null);
    expect(el.querySelector('.journey-tabs')).to.equal(null);
    expect(el.querySelector('.journey-board-refresh')).to.exist;
  });

  it('replaces the board with the error panel when the action handler throws', async () => {
    const errorLog = sinon.stub(console, 'error');
    const actionHandler = sinon.stub().rejects(new Error('network error'));
    const el = makeInstance({
      toDoCards: [{ id: 9, title: 'Title', description: 'd' }],
      actionHandler,
    });
    await el.updateComplete;

    const toggle = el.querySelector('.journey-card-toggle');
    toggle.click();
    await flushMicrotasks();
    await el.updateComplete;

    expect(toggle.isConnected).to.be.false;
    expect(el.cardStates.get(9).disabled).to.be.false;
    expect(el.querySelector('.journey-board-refresh')).to.exist;
    expect(el.querySelector('.journey-board')).to.equal(null);
    expect(errorLog.calledOnce).to.be.true;
  });

  it('ignores toggle clicks while a request is already in flight', async () => {
    let resolveAction;
    const actionHandler = sinon.stub().returns(new Promise((resolve) => { resolveAction = resolve; }));
    const el = makeInstance({
      toDoCards: [{ id: 12, title: 'Title', description: 'd' }],
      actionHandler,
    });
    await el.updateComplete;

    const toggle = el.querySelector('.journey-card-toggle');
    toggle.click();
    await el.updateComplete;
    expect(toggle.hasAttribute('disabled')).to.be.true;

    toggle.click();
    await el.updateComplete;
    expect(actionHandler.calledOnce).to.be.true;

    resolveAction(true);
    await flushMicrotasks();
    await el.updateComplete;
    expect(toggle.textContent.trim()).to.contain('Undo');
    expect(toggle.hasAttribute('disabled')).to.be.false;
  });

  it('removes all cards and controls when one card action fails', async () => {
    const actionHandler = sinon.stub().resolves(false);
    const el = makeInstance({
      toDoCards: [
        { id: 30, title: 'Card A', description: 'd' },
        { id: 31, title: 'Card B', description: 'd' },
      ],
      actionHandler,
    });
    await el.updateComplete;

    const toggles = el.querySelectorAll('.journey-card-toggle');
    toggles[0].click();
    await flushMicrotasks();
    await el.updateComplete;

    expect(el.querySelector('.journey-card-toggle')).to.equal(null);
    expect(el.querySelector('.journey-card')).to.equal(null);
    expect(el.querySelector('.open-task-link')).to.equal(null);
    expect(el.querySelector('.journey-board-tab-btn')).to.equal(null);
    expect(el.querySelector('.journey-board-refresh')).to.exist;
  });

  ['failure', 'exception'].forEach((failure) => {
    it(`continues queued actions after a request ${failure} while preserving recovery UI`, async () => {
      sinon.stub(console, 'error');
      let finishFirst;
      const actionHandler = sinon.stub();
      actionHandler.onFirstCall().returns(new Promise((resolve, reject) => {
        finishFirst = failure === 'failure'
          ? () => resolve(false) : () => reject(new Error('Request failed'));
      }));
      actionHandler.onSecondCall().resolves(true);
      const el = makeInstance({
        toDoCards: [{ id: 1, title: 'First card' }, { id: 2, title: 'Second card' }],
        actionHandler,
      });
      await el.updateComplete;
      const toggles = el.querySelectorAll('.journey-card-toggle');
      toggles[0].click();
      toggles[1].click();
      await flushMicrotasks();
      expect(actionHandler.calledOnceWithExactly(1, 'complete')).to.be.true;

      finishFirst();
      await el.actionQueue;

      expect(actionHandler.secondCall.args).to.deep.equal([2, 'complete']);
      expect(el.cardStates.get(1)).to.include({ action: 'complete', disabled: false });
      expect(el.cardStates.get(2)).to.include({ action: 'undo', disabled: false });
      expect(el.querySelector('.journey-board-refresh')).to.exist;
      expect(el.querySelector('.journey-board')).to.equal(null);
    });
  });

  it('refreshes state after a failed action without repeating that action', async () => {
    let resolveRefresh;
    const refreshState = sinon.stub().returns(new Promise((resolve) => { resolveRefresh = resolve; }));
    const actionHandler = sinon.stub().resolves(false);
    const el = makeInstance({
      toDoCards: [{ id: 1, title: 'Cached card' }],
      actionHandler,
      refreshState,
      cardData: {
        todoCards: [{ id: 2, title: 'Next card' }],
        completedCards: [{ id: 1, title: 'Completed card' }],
      },
    });
    await el.updateComplete;
    el.querySelector('.journey-card-toggle').click();
    await flushMicrotasks();
    await el.updateComplete;

    const refreshButton = el.querySelector('.journey-board-refresh');
    refreshButton.click();
    refreshButton.click();
    await flushMicrotasks();
    await el.updateComplete;
    expect(refreshState.calledOnce).to.be.true;
    expect(actionHandler.calledOnce).to.be.true;
    expect(el.querySelector('.journey-loader')).to.equal(null);
    expect(el.querySelector('.journey-board')).to.equal(null);
    expect(el.querySelector('.journey-tabs')).to.equal(null);
    expect(el.querySelector('.journey-board-refresh')).to.equal(refreshButton);
    expect(refreshButton.disabled).to.be.true;
    expect(refreshButton.getAttribute('aria-disabled')).to.equal('true');

    resolveRefresh({ success: true });
    await el.refreshPromise;
    await el.updateComplete;
    expect(el.querySelector('.journey-board-status')).to.equal(null);
    expect(el.querySelector('.journey-card .heading-m').textContent).to.equal('Cached card');
    expect(el.calculateCardData.called).to.be.false;
    expect(actionHandler.calledOnce).to.be.true;
  });

  it('keeps the error panel when the recovery refresh also fails', async () => {
    sinon.stub(console, 'error');
    const refreshState = sinon.stub().rejects(new Error('Still unavailable'));
    const el = makeInstance({
      toDoCards: [{ id: 1, title: 'Cached card' }],
      actionHandler: sinon.stub().resolves(false),
      refreshState,
    });
    await el.updateComplete;
    el.querySelector('.journey-card-toggle').click();
    await flushMicrotasks();
    el.querySelector('.journey-board-refresh').click();
    await flushMicrotasks();
    await el.updateComplete;

    expect(refreshState.calledOnce).to.be.true;
    expect(el.querySelector('.journey-board')).to.equal(null);
    expect(el.querySelector('.journey-tabs')).to.equal(null);
    expect(el.querySelector('.journey-board-refresh')).to.exist;
    expect(el.querySelector('.journey-board-refresh').disabled).to.be.false;
    expect(el.querySelector('.journey-board-refresh').getAttribute('aria-disabled')).to.equal('false');
    expect(el.loading).to.be.false;
    expect(el.querySelector('.journey-loader')).to.equal(null);
  });

  it('waits for queued actions before refreshing their states without replacing cards', async () => {
    let resolveOldAction;
    const actionHandler = sinon.stub();
    actionHandler.withArgs(1, 'complete').returns(new Promise((resolve) => { resolveOldAction = resolve; }));
    let resolveQueuedAction;
    actionHandler.withArgs(2, 'complete').returns(new Promise((resolve) => {
      resolveQueuedAction = resolve;
    }));
    const el = makeInstance({
      toDoCards: [{ id: 1, title: 'First card' }, { id: 2, title: 'Second card' }],
      actionHandler,
      cardData: {
        todoCards: [{ id: 3, title: 'Refreshed card' }],
        completedCards: [],
      },
    });
    await el.updateComplete;
    const toggles = el.querySelectorAll('.journey-card-toggle');
    toggles[0].click();
    toggles[1].click();
    await flushMicrotasks();
    expect(actionHandler.calledOnceWithExactly(1, 'complete')).to.be.true;
    el.refreshCards();
    await flushMicrotasks();
    expect(el.refreshState.called).to.be.false;

    resolveOldAction(false);
    await flushMicrotasks();
    expect(actionHandler.secondCall.args).to.deep.equal([2, 'complete']);
    expect(el.refreshState.called).to.be.false;
    resolveQueuedAction(true);
    await el.refreshPromise;
    await el.updateComplete;
    expect([...el.querySelectorAll('.journey-card .heading-m')].map((heading) => heading.textContent))
      .to.deep.equal(['First card', 'Second card']);
    expect(el.cardStates.get(1).disabled).to.be.false;
    expect(el.cardStates.get(2).disabled).to.be.false;
    expect(el.calculateCardData.called).to.be.false;
    expect(el.querySelector('.journey-board-status')).to.equal(null);
    expect(el.refreshState.calledOnce).to.be.true;
  });

  it('rewrites action links for cards on the completed tab even though it is not in the DOM at page load', async () => {
    const el = makeInstance({
      toDoCards: [{ id: 1, title: 'To do card', description: 'd' }],
      completedCards: [
        { id: 2, title: 'Completed card', description: 'd', actionLink: 'https://partners.adobe.com/task' },
      ],
    });
    await el.updateComplete;

    el.setTab(1);
    await el.updateComplete;

    const link = el.querySelector('.journey-card .open-task-link');
    expect(link.getAttribute('href')).to.equal('https://partners.stage.adobe.com/task');
  });

  [[], [{ id: 3, title: 'Evergreen', neverCompletesCard: true }]].forEach((completedCards) => {
    it(`disables the completed tab with ${completedCards.length ? 'only never-completing' : 'no completed'} cards`, async () => {
      const el = makeInstance({
        toDoCards: [{ id: 1, title: 'To do card' }],
        completedCards,
        tab: 1,
      });
      await el.updateComplete;

      const completedTabBtn = el.querySelectorAll('.journey-board-tab-btn')[1];
      expect(completedTabBtn.textContent).to.contain('Completed (0)');
      expect(completedTabBtn.disabled).to.be.true;
      expect(completedTabBtn.getAttribute('aria-disabled')).to.equal('true');

      completedTabBtn.click();
      el.setTab(1);
      await el.updateComplete;

      expect(el.tab).to.equal(0);
      expect(el.querySelector('.journey-card .heading-m').textContent).to.equal('To do card');
    });
  });

  it('enables the completed tab when completed cards become available', async () => {
    const el = makeInstance({ toDoCards: [{ id: 1, title: 'To do card' }] });
    await el.updateComplete;
    const completedTabBtn = el.querySelectorAll('.journey-board-tab-btn')[1];
    expect(completedTabBtn.disabled).to.be.true;

    el.completedCards = [{ id: 2, title: 'Completed card' }];
    await el.updateComplete;

    expect(completedTabBtn.disabled).to.be.false;
    expect(completedTabBtn.getAttribute('aria-disabled')).to.equal('false');
    completedTabBtn.click();
    await el.updateComplete;
    expect(el.tab).to.equal(1);
    expect(el.querySelector('.journey-card .heading-m').textContent).to.equal('Completed card');
  });

  it('preserves the completed tab and its original cards when refreshing', async () => {
    const el = makeInstance({
      toDoCards: [{ id: 1, title: 'To do card' }],
      completedCards: [{ id: 2, title: 'Completed card' }],
      tab: 1,
    });
    await el.updateComplete;
    expect(el.tab).to.equal(1);

    el.calculateCardData.returns({
      todoCards: [{ id: 3, title: 'Refreshed to do card' }],
      completedCards: [],
    });
    await el.refreshCards();
    await el.updateComplete;

    expect(el.tab).to.equal(1);
    expect(el.querySelectorAll('.journey-board-tab-btn')[1].disabled).to.be.false;
    expect(el.querySelector('.journey-card .heading-m').textContent).to.equal('Completed card');
    expect(el.completedCards.map((card) => card.id)).to.deep.equal([2]);
    expect(el.calculateCardData.called).to.be.false;
  });

  it('switches tabs and renders the completed cards list', async () => {
    const el = makeInstance({
      toDoCards: [{ id: 1, title: 'To do card', description: 'd' }],
      completedCards: [{ id: 2, title: 'Completed card', description: 'd' }],
    });
    await el.updateComplete;

    expect(el.querySelector('.journey-board-tab-btn[variant="primary"]').textContent).to.contain('To do');

    const completedTabBtn = el.querySelectorAll('.journey-board-tab-btn')[1];
    expect(completedTabBtn.textContent).to.contain('Completed');
    expect(completedTabBtn.textContent).to.contain('1');

    completedTabBtn.click();
    await el.updateComplete;

    expect(el.tab).to.equal(1);
    const card = el.querySelector('.journey-card');
    expect(card.querySelector('.heading-m').textContent).to.equal('Completed card');
    expect(card.querySelector('.journey-card-toggle')).to.equal(null);
  });

  it('excludes never-completing cards from the completed tab count and list', async () => {
    const el = makeInstance({
      completedCards: [
        { id: 2, title: 'Completed card', description: 'd' },
        { id: 3, title: 'Evergreen', description: 'd', neverCompletesCard: true },
      ],
    });
    await el.updateComplete;

    const completedTabBtn = el.querySelectorAll('.journey-board-tab-btn')[1];
    expect(completedTabBtn.textContent).to.contain('1');

    el.setTab(1);
    await el.updateComplete;

    const cards = el.querySelectorAll('.journey-card');
    expect(cards.length).to.equal(1);
    expect(cards[0].querySelector('.heading-m').textContent).to.equal('Completed card');
  });

  describe('completed-card analytics', () => {
    beforeEach(() => {
      document.cookie = 'partner_user_state={"DXP":{"completedCards":[1]}}; Path=/';
    });

    afterEach(() => {
      document.cookie = 'partner_user_state=; Path=/; Max-Age=0;';
    });

    it('queues complete and undo actions and renders each result before starting the next request', async () => {
      const resolvers = [];
      const actionHandler = sinon.stub().callsFake(() => new Promise((resolve) => {
        resolvers.push(resolve);
      }));
      const el = makeInstance({
        segment: 'user-technology',
        toDoCards: [{ id: 35, title: 'First card' }, { id: 36, title: 'Second card' }],
        actionHandler,
      });
      await el.updateComplete;
      const toggles = el.querySelectorAll('.journey-card-toggle');
      const assertCount = (count) => {
        expect(el.analyticsCompletedCardCount).to.equal(count);
        expect(el.querySelector('.journey-board').getAttribute('daa-ll'))
          .to.contain(`completed cards: ${count}`);
      };

      toggles[0].click();
      toggles[1].click();
      await flushMicrotasks();
      expect(actionHandler.calledOnceWithExactly(35, 'complete')).to.be.true;
      toggles.forEach((toggle) => {
        expect(toggle.disabled).to.be.true;
        expect(toggle.textContent).to.contain('Mark as seen');
      });
      toggles[1].click();
      expect(actionHandler.calledOnce).to.be.true;

      document.cookie = 'partner_user_state={"DXP":{"completedCards":[1]}}; Path=/';
      resolvers[0](true);
      await flushMicrotasks();
      expect(actionHandler.secondCall.args).to.deep.equal([36, 'complete']);
      expect(toggles[0].disabled).to.be.false;
      expect(toggles[0].textContent).to.contain('Undo');
      expect(toggles[1].disabled).to.be.true;
      assertCount(1);

      toggles[0].click();
      await flushMicrotasks();
      expect(toggles[0].disabled).to.be.true;
      expect(actionHandler.calledTwice).to.be.true;

      document.cookie = 'partner_user_state={"DXP":{"completedCards":[1,3]}}; Path=/';
      resolvers[1](true);
      await flushMicrotasks();
      expect(actionHandler.thirdCall.args).to.deep.equal([35, 'undo']);
      expect(toggles[1].disabled).to.be.false;
      expect(toggles[1].textContent).to.contain('Undo');
      assertCount(2);

      document.cookie = 'partner_user_state={"DXP":{"completedCards":[3]}}; Path=/';
      resolvers[2](true);
      await el.actionQueue;
      expect(toggles[0].disabled).to.be.false;
      expect(toggles[0].textContent).to.contain('Mark as seen');
      expect(actionHandler.callCount).to.equal(3);
      assertCount(1);
    });

    it('reads the latest journey count after complete and undo without changing displayed cards', async () => {
      const actionHandler = sinon.stub().callsFake(async (cardId, action) => {
        const completedCards = action === 'complete' ? [1, 3, 15, 99] : [1, 99];
        document.cookie = `partner_user_state=${JSON.stringify({ DXP: { completedCards } })}; Path=/`;
        return true;
      });
      const el = makeInstance({
        initialize: true,
        segment: 'user-technology',
        cardData: {
          todoCards: [{ id: 35, title: 'Current card' }],
          completedCards: [{ id: 1, title: 'Completed card' }],
        },
        actionHandler,
      });
      await el.updateComplete;
      await el.refreshPromise;
      await el.updateComplete;

      expect(el.analyticsCompletedCardCount).to.equal(1);
      expect(el.querySelector('.journey-board').getAttribute('daa-ll')).to.contain('completed cards: 1');
      const card = el.querySelector('.journey-card');
      card.querySelector('.journey-card-toggle').click();
      await flushMicrotasks();
      await el.updateComplete;

      expect(el.analyticsCompletedCardCount).to.equal(3);
      expect(el.querySelector('.journey-board').getAttribute('daa-ll')).to.contain('completed cards: 3');
      expect(el.completedCards.map((completedCard) => completedCard.id)).to.deep.equal([1]);
      expect(el.querySelectorAll('.journey-board-tab-btn')[1].textContent).to.contain('Completed (1)');
      expect(el.querySelector('.journey-card')).to.equal(card);

      el.setTab(1);
      await el.updateComplete;
      expect(el.querySelector('.journey-board').getAttribute('daa-ll'))
        .to.contain('Journey board completed cards | user technology');
      expect(el.querySelector('.journey-board').getAttribute('daa-ll')).to.contain('completed cards: 3');

      el.setTab(0);
      await el.updateComplete;
      el.querySelector('.journey-card-toggle').click();
      await flushMicrotasks();
      await el.updateComplete;

      expect(actionHandler.secondCall.args).to.deep.equal([35, 'undo']);
      expect(el.analyticsCompletedCardCount).to.equal(1);
      expect(el.querySelector('.journey-board').getAttribute('daa-ll')).to.contain('completed cards: 1');
      expect(el.completedCards.map((completedCard) => completedCard.id)).to.deep.equal([1]);
    });

    it('refreshes analytics from the cookie without changing either card list', async () => {
      const el = makeInstance({
        segment: 'user-technology',
        toDoCards: [{ id: 35, title: 'Current card' }],
        cardData: {
          todoCards: [{ id: 35, title: 'Current card' }],
          completedCards: [{ id: 1 }, { id: 3 }],
        },
      });
      await el.updateComplete;
      document.cookie = 'partner_user_state={"DXP":{"completedCards":[1,3,99]}}; Path=/';
      await el.refreshCards();
      await el.updateComplete;

      expect(el.analyticsCompletedCardCount).to.equal(2);
      expect(el.querySelector('.journey-board').getAttribute('daa-ll')).to.contain('completed cards: 2');
      expect(el.toDoCards.map((card) => card.id)).to.deep.equal([35]);
      expect(el.completedCards).to.deep.equal([]);
      expect(el.calculateCardData.called).to.be.false;
    });

    it('reconciles complete, undo and seen buttons while preserving every card and its order', async () => {
      const refreshState = sinon.stub().callsFake(async () => {
        document.cookie = 'partner_user_state={"DXP":{"completedCards":[1,15,99]}}; Path=/';
        return { success: true };
      });
      const el = makeInstance({
        segment: 'user-technology',
        toDoCards: [
          { id: 1, title: 'First card' },
          { id: 3, title: 'Second card' },
          { id: 15, title: 'Evergreen card', neverCompletesCard: true },
        ],
        completedCards: [{ id: 8, title: 'Previously completed card' }],
        refreshState,
        cardData: { todoCards: [], completedCards: [] },
      });
      await el.updateComplete;
      const originalCards = el.toDoCards;
      const originalCompletedCards = el.completedCards;
      el.setCardState(1, { ...el.cardStates.get(1), disabled: true });
      el.setCardState(3, { ...el.cardStates.get(3), action: 'undo', disabled: true });
      el.loadError = true;
      await el.updateComplete;

      await el.refreshCards();
      await el.updateComplete;

      expect(el.toDoCards).to.equal(originalCards);
      expect(el.completedCards).to.equal(originalCompletedCards);
      expect(el.calculateCardData.called).to.be.false;
      expect(el.isConnected).to.be.true;
      const toggles = el.querySelectorAll('.journey-card-toggle');
      expect([...el.querySelectorAll('.journey-card .heading-m')].map((heading) => heading.textContent))
        .to.deep.equal(['First card', 'Second card', 'Evergreen card']);
      expect(toggles[0].textContent).to.contain('Undo');
      expect(toggles[1].textContent).to.contain('Mark as seen');
      expect(toggles[2].textContent).to.contain('Undo');
      toggles.forEach((toggle) => {
        expect(toggle.disabled).to.be.false;
        expect(toggle.getAttribute('aria-disabled')).to.equal('false');
      });
      expect(el.analyticsCompletedCardCount).to.equal(2);
      expect(el.completedCardCount).to.equal(1);

      document.cookie = 'partner_user_state={"DXP":{"completedCards":[1,3,15]}}; Path=/';
      refreshState.resolves({ success: true });
      await el.refreshCards();
      await el.updateComplete;

      expect(el.toDoCards).to.equal(originalCards);
      expect(el.isConnected).to.be.true;
      expect(el.querySelectorAll('.journey-card-toggle').length).to.equal(3);
      expect(el.cardStates.get(3).action).to.equal('undo');
      expect(el.analyticsCompletedCardCount).to.equal(3);
    });

    it('reads a returned state cookie even when the action is rejected', async () => {
      const el = makeInstance({
        segment: 'user-technology',
        toDoCards: [{ id: 35, title: 'Current card' }],
        actionHandler: sinon.stub().callsFake(async () => {
          document.cookie = 'partner_user_state={"DXP":{"completedCards":[1,3,99]}}; Path=/';
          return false;
        }),
      });
      await el.updateComplete;
      el.querySelector('.journey-card-toggle').click();
      await flushMicrotasks();
      await el.updateComplete;

      expect(el.analyticsCompletedCardCount).to.equal(2);
      expect(el.querySelector('.journey-board-refresh')).to.exist;
    });
  });

  describe('runtime requests owned by the component', () => {
    let originalIms;
    let originalImsReady;
    let originalUrl;

    beforeEach(() => {
      originalIms = window.adobeIMS;
      originalImsReady = window.dxpImsReady;
      originalUrl = window.location.href;
      window.adobeIMS = { getAccessToken: () => ({ token: 'test-ims-token' }) };
      window.dxpImsReady = true;
      window.history.replaceState({}, '', '/digitalexperience/');
      document.cookie = 'partner_user_state=; Path=/; Max-Age=0;';
    });

    afterEach(() => {
      window.adobeIMS = originalIms;
      window.dxpImsReady = originalImsReady;
      window.history.replaceState({}, '', originalUrl);
      document.cookie = 'partner_user_state=; Path=/; Max-Age=0;';
    });

    it('renders existing cookie state without a request, then refreshes only when the button is clicked', async () => {
      const el = document.createElement('journey-cards');
      el.blockData = { localizedText };
      el.segment = 'user-solution';
      el.handleUserAction = sinon.stub().resolves(false);
      const fetchStub = sinon.stub(window, 'fetch').callsFake(async () => {
        expect(el.querySelector('.journey-loader')).to.equal(null);
        expect(el.querySelector('[role="alert"]')).to.exist;
        expect(el.querySelector('.journey-board-refresh').disabled).to.be.true;
        expect(el.querySelector('.journey-board')).to.equal(null);
        document.cookie = 'partner_user_state={"DXP":{"completedCards":[1]}}; Path=/';
        return new Response(JSON.stringify('User state refreshed'), { status: 200 });
      });
      document.body.append(el);
      await el.updateComplete;
      await el.refreshPromise;
      await el.updateComplete;

      expect(fetchStub.called).to.be.false;
      expect(el.completedCards).to.deep.equal([]);
      expect(el.querySelector('.journey-card')).to.exist;
      const originalCards = el.toDoCards;
      el.querySelector('.journey-card-toggle').click();
      await flushMicrotasks();
      await el.updateComplete;
      expect(fetchStub.called).to.be.false;
      el.querySelector('.journey-board-refresh').click();
      await el.refreshPromise;
      await el.updateComplete;

      expect(fetchStub.calledOnce).to.be.true;
      expect(JSON.parse(fetchStub.firstCall.args[1].body).action).to.equal('refreshPartnerUserState');
      expect(el.completedCards).to.deep.equal([]);
      expect(el.toDoCards).to.equal(originalCards);
      expect(el.toDoCards.some((card) => card.id === 1)).to.be.true;
      expect(el.cardStates.get(1)).to.include({ action: 'undo', disabled: false });
      expect(el.analyticsCompletedCardCount).to.equal(1);
      expect(el.querySelector('.journey-loader')).to.equal(null);
      expect(el.querySelector('.journey-card')).to.exist;
    });

    [['complete', 'cardCompleted'], ['undo', 'cardUndo']].forEach(([action, runtimeAction]) => {
      it(`sends ${runtimeAction} with numeric card ids and accepts a JSON string response`, async () => {
        const fetchStub = sinon.stub(window, 'fetch')
          .resolves(new Response(JSON.stringify('Card completed'), { status: 200 }));
        const el = makeInstance();

        expect(await el.handleUserAction('7', action)).to.be.true;
        expect(fetchStub.calledOnce).to.be.true;
        const body = JSON.parse(fetchStub.firstCall.args[1].body);
        expect(body.action).to.equal(runtimeAction);
        expect(body.stateUpdates).to.deep.equal({ cards: [7] });
      });
    });

    ['request', 'response body'].forEach((stall) => {
      it(`shows the refresh button when updating state times out during the ${stall}`, async () => {
        const clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        sinon.stub(console, 'error');
        const fetchStub = sinon.stub(window, 'fetch');
        fetchStub.onFirstCall().callsFake(async (url, { signal }) => {
          const pending = new Promise((resolve, reject) => {
            signal.addEventListener('abort', () => {
              reject(new DOMException('Request aborted', 'AbortError'));
            }, { once: true });
          });
          return stall === 'request' ? pending : { ok: true, status: 200, json: () => pending };
        });
        fetchStub.onSecondCall().resolves(new Response(JSON.stringify('User state refreshed'), { status: 200 }));
        const el = makeInstance({
          toDoCards: [{ id: 7, title: 'Current card' }],
          cardData: {
            todoCards: [{ id: 8, title: 'Next card' }],
            completedCards: [{ id: 7, title: 'Completed card' }],
          },
        });
        el.refreshState = JourneyCards.prototype.refreshState;
        await el.updateComplete;

        el.querySelector('.journey-card-toggle').click();
        await clock.tickAsync(9999);
        expect(el.cardStates.get(7).disabled).to.be.true;
        expect(el.querySelector('.journey-board-refresh')).to.equal(null);
        await clock.tickAsync(1);
        await el.updateComplete;

        expect(el.cardStates.get(7).disabled).to.be.false;
        expect(el.querySelector('.journey-board')).to.equal(null);
        expect(el.querySelector('.journey-board-refresh')).to.exist;
        expect(fetchStub.calledOnce).to.be.true;

        el.querySelector('.journey-board-refresh').click();
        await el.refreshPromise;
        await el.updateComplete;

        expect(fetchStub.calledTwice).to.be.true;
        expect(JSON.parse(fetchStub.firstCall.args[1].body).action).to.equal('cardCompleted');
        expect(JSON.parse(fetchStub.secondCall.args[1].body).action).to.equal('refreshPartnerUserState');
        expect(el.querySelector('.journey-board-refresh')).to.equal(null);
        expect(el.querySelector('.journey-card .heading-m').textContent).to.equal('Current card');
        expect(el.cardStates.get(7).disabled).to.be.false;
        expect(el.calculateCardData.called).to.be.false;
      });
    });

    [400, 403, 404, 500, 502, 503].forEach((status) => {
      it(`shows recovery instead of stale cards when the refresh returns HTTP ${status}`, async () => {
        sinon.stub(console, 'error');
        const fetchStub = sinon.stub(window, 'fetch')
          .resolves(new Response(JSON.stringify({ error: 'Refresh failed' }), { status }));
        const el = document.createElement('journey-cards');
        el.blockData = { localizedText };
        el.segment = 'user-solution';
        const calculate = sinon.spy(el, 'calculateCardData');
        document.body.append(el);
        await el.updateComplete;
        await el.refreshPromise;
        await el.updateComplete;
        expect(fetchStub.called).to.be.false;
        calculate.resetHistory();

        await el.refreshCards();
        await el.updateComplete;

        expect(fetchStub.calledOnce).to.be.true;
        expect(calculate.called).to.be.false;
        expect(el.querySelector('.journey-loader')).to.equal(null);
        expect(el.querySelector('.journey-board')).to.equal(null);
        expect(el.querySelector('.journey-board-refresh')).to.exist;
      });
    });
  });
});

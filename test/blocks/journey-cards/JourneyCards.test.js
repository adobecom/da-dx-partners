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
  '{{mark-complete}}': 'Mark complete',
  '{{undo}}': 'Undo',
  '{{revisit-task}}': 'Revisit task',
  '{{loading-cards}}': 'Loading cards',
  '{{refreshing-cards}}': 'Refreshing cards',
  '{{cards-load-error}}': "We couldn't confirm your latest card state.",
  '{{refresh-cards}}': 'Refresh to continue',
};

function makeInstance({
  toDoCards = [],
  completedCards = [],
  actionHandler = null,
  tab = 0,
  cardDataPromise = null,
  refreshHandler = null,
} = {}) {
  const el = document.createElement('journey-cards');
  el.blockData = { localizedText };
  el.toDoCards = toDoCards;
  el.completedCards = completedCards;
  el.actionHandler = actionHandler;
  el.tab = tab;
  el.cardDataPromise = cardDataPromise;
  el.refreshHandler = refreshHandler;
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

  it('keeps cached cards visible but inert under the refresh overlay until new data resolves', async () => {
    let resolveCards;
    const cardDataPromise = new Promise((resolve) => { resolveCards = resolve; });
    const actionHandler = sinon.stub().resolves(true);
    const el = makeInstance({
      cardDataPromise,
      actionHandler,
      toDoCards: [{ id: 1, title: 'Cached card' }],
    });
    await el.updateComplete;

    expect(el.querySelector('loading-spinner').getAttribute('text')).to.equal('Refreshing cards');
    expect(el.querySelector('[role="status"]').getAttribute('aria-busy')).to.equal('true');
    expect(el.querySelector('.heading-l').textContent).to.equal('Cached card');
    expect(el.querySelector('.journey-board-content').inert).to.be.true;
    expect(el.querySelector('.journey-card-toggle').hasAttribute('disabled')).to.be.true;
    expect(el.querySelector('.journey-board-tab-btn').hasAttribute('disabled')).to.be.true;
    el.querySelector('.open-task-link').focus();
    expect(document.activeElement).not.to.equal(el.querySelector('.open-task-link'));
    el.setTab(1);
    await el.handleToggle(el.toDoCards[0], new Event('click'));
    expect(el.tab).to.equal(0);
    expect(actionHandler.called).to.be.false;

    resolveCards({
      todoCards: [{ id: 7, title: 'Loaded card' }],
      completedCards: [{ id: 2, title: 'Completed card' }],
    });
    await flushMicrotasks();
    await el.updateComplete;

    expect(el.querySelector('loading-spinner')).to.equal(null);
    expect(el.querySelector('.journey-board-content').inert).to.be.false;
    expect(el.querySelector('.journey-card').classList.contains('recommended')).to.be.true;
    expect(el.querySelector('.heading-l').textContent).to.equal('Loaded card');
    expect(el.querySelectorAll('.journey-board-tab-btn')[1].textContent).to.contain('1');
    el.querySelector('.journey-card-toggle').click();
    await flushMicrotasks();
    expect(actionHandler.calledOnceWithExactly(7, 'complete')).to.be.true;
  });

  it('keeps cached cards blocked under an error overlay when loading fails', async () => {
    const errorLog = sinon.stub(console, 'error');
    const error = new Error('Refresh failed');
    let rejectCards;
    const cardDataPromise = new Promise((resolve, reject) => { rejectCards = reject; });
    const el = makeInstance({
      cardDataPromise,
      toDoCards: [{ id: 1, title: 'Stale card' }],
    });
    await el.updateComplete;

    rejectCards(error);
    await flushMicrotasks();
    await el.updateComplete;

    expect(el.querySelector('loading-spinner')).to.equal(null);
    expect(el.querySelector('.heading-l').textContent).to.equal('Stale card');
    expect(el.querySelector('.journey-board-content').inert).to.be.true;
    expect(el.querySelector('[role="alert"]').textContent).to.contain("We couldn't confirm your latest card state.");
    expect(el.querySelector('.journey-board-refresh').textContent).to.contain('Refresh to continue');
    expect(errorLog.calledOnceWithExactly('Unable to load journey cards:', error)).to.be.true;
  });

  it('ignores an obsolete promise when a newer card-data request replaces it', async () => {
    let resolveOldCards;
    let resolveNewCards;
    const oldPromise = new Promise((resolve) => { resolveOldCards = resolve; });
    const newPromise = new Promise((resolve) => { resolveNewCards = resolve; });
    const el = makeInstance({ cardDataPromise: oldPromise });
    await el.updateComplete;
    expect(el.querySelector('loading-spinner').getAttribute('text')).to.equal('Loading cards');

    el.cardDataPromise = newPromise;
    await el.updateComplete;
    resolveOldCards({ todoCards: [{ id: 1, title: 'Old card' }], completedCards: [] });
    await flushMicrotasks();
    await el.updateComplete;
    expect(el.querySelector('loading-spinner')).to.exist;

    resolveNewCards({ todoCards: [{ id: 2, title: 'New card' }], completedCards: [] });
    await flushMicrotasks();
    await el.updateComplete;
    expect(el.querySelector('.heading-l').textContent).to.equal('New card');
  });

  it('removes an empty board after the card-data promise resolves', async () => {
    const el = makeInstance({ cardDataPromise: Promise.resolve({ todoCards: [], completedCards: [] }) });
    await flushMicrotasks();
    expect(el.isConnected).to.be.false;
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
    expect(card.querySelector('.heading-l').textContent).to.equal('Title');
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

  it('does not render a toggle button for never-completing cards on the default tab', async () => {
    const el = makeInstance({
      toDoCards: [
        { id: 3, title: 'Evergreen', description: 'd', neverCompletesCard: true },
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
    expect(toggle.textContent.trim()).to.contain('Mark complete');

    toggle.click();
    await flushMicrotasks();
    await el.updateComplete;

    expect(actionHandler.calledOnceWithExactly(7, 'complete')).to.be.true;
    expect(toggle.textContent.trim()).to.contain('Undo');
  });

  it('blocks the board when the action handler reports failure', async () => {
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

    expect(toggle.textContent.trim()).to.contain('Mark complete');
    expect(toggle.hasAttribute('disabled')).to.be.true;
    expect(el.querySelector('.journey-board-content').inert).to.be.true;
    expect(el.querySelector('.journey-board-refresh')).to.exist;
  });

  it('blocks the board when the action handler throws', async () => {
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

    expect(toggle.textContent.trim()).to.contain('Mark complete');
    expect(el.querySelector('.journey-board-refresh')).to.exist;
    expect(toggle.hasAttribute('disabled')).to.be.true;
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

  it('disables every card toggle on the board when the action handler reports failure', async () => {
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

    toggles.forEach((toggle) => {
      expect(toggle.hasAttribute('disabled')).to.be.true;
      expect(toggle.textContent.trim()).to.contain('Mark complete');
    });
  });

  it('refreshes state after a failed action without repeating that action', async () => {
    let resolveRefresh;
    const refreshHandler = sinon.stub().returns(new Promise((resolve) => { resolveRefresh = resolve; }));
    const actionHandler = sinon.stub().resolves(false);
    const el = makeInstance({
      toDoCards: [{ id: 1, title: 'Cached card' }],
      actionHandler,
      refreshHandler,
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
    expect(refreshHandler.calledOnce).to.be.true;
    expect(actionHandler.calledOnce).to.be.true;
    expect(el.querySelector('loading-spinner')).to.exist;
    expect(el.querySelector('.journey-board-content').inert).to.be.true;
    expect(el.querySelector('.heading-l').textContent).to.equal('Cached card');

    resolveRefresh({
      todoCards: [{ id: 2, title: 'Next card' }],
      completedCards: [{ id: 1, title: 'Completed card' }],
    });
    await flushMicrotasks();
    await el.updateComplete;
    expect(el.querySelector('.journey-board-overlay')).to.equal(null);
    expect(el.querySelector('.journey-board-content').inert).to.be.false;
    expect(el.querySelector('.heading-l').textContent).to.equal('Next card');
    expect(actionHandler.calledOnce).to.be.true;
  });

  it('keeps the error overlay when the recovery refresh also fails', async () => {
    sinon.stub(console, 'error');
    const refreshHandler = sinon.stub().rejects(new Error('Still unavailable'));
    const el = makeInstance({
      toDoCards: [{ id: 1, title: 'Cached card' }],
      actionHandler: sinon.stub().resolves(false),
      refreshHandler,
    });
    await el.updateComplete;
    el.querySelector('.journey-card-toggle').click();
    await flushMicrotasks();
    el.querySelector('.journey-board-refresh').click();
    await flushMicrotasks();
    await el.updateComplete;

    expect(refreshHandler.calledOnce).to.be.true;
    expect(el.querySelector('.heading-l').textContent).to.equal('Cached card');
    expect(el.querySelector('.journey-board-content').inert).to.be.true;
    expect(el.querySelector('.journey-board-refresh')).to.exist;
    expect(el.querySelector('loading-spinner')).to.equal(null);
  });

  it('ignores a late action response after a recovery refresh has replaced the board', async () => {
    let resolveOldAction;
    const actionHandler = sinon.stub();
    actionHandler.withArgs(1, 'complete').returns(new Promise((resolve) => { resolveOldAction = resolve; }));
    actionHandler.withArgs(2, 'complete').resolves(false);
    const el = makeInstance({
      toDoCards: [{ id: 1, title: 'First card' }, { id: 2, title: 'Second card' }],
      actionHandler,
      refreshHandler: sinon.stub().resolves({
        todoCards: [{ id: 3, title: 'Refreshed card' }],
        completedCards: [],
      }),
    });
    await el.updateComplete;
    const toggles = el.querySelectorAll('.journey-card-toggle');
    toggles[0].click();
    toggles[1].click();
    await flushMicrotasks();
    el.querySelector('.journey-board-refresh').click();
    await flushMicrotasks();

    resolveOldAction(false);
    await flushMicrotasks();
    await el.updateComplete;
    expect(el.querySelector('.heading-l').textContent).to.equal('Refreshed card');
    expect(el.querySelector('.journey-board-overlay')).to.equal(null);
    expect(el.querySelector('.journey-board-content').inert).to.be.false;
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
    expect(card.querySelector('.heading-l').textContent).to.equal('Completed card');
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
    expect(cards[0].querySelector('.heading-l').textContent).to.equal('Completed card');
  });
});

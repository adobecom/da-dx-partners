import { getLibs } from '../../scripts/utils.js';
import { getUpdatedHref } from '../../scripts/rewriteLinks.js';
import { refreshPartnerUserState, updateDxpState } from '../../scripts/partnerStateUtils.js';
import {
  calculateCardData,
  getCompletedJourneyCardIds,
  getCurrentJourneyCompletedCards,
} from './utils.js';

const miloLibs = getLibs();
const { html, LitElement, repeat } = await import(`${miloLibs}/deps/lit-all.min.js`);
const { processTrackingLabels } = await import(`${miloLibs}/martech/attributes.js`);

function getToggleIconSrc(action) {
  return action === 'undo'
    ? '/eds/img/icons/undo.svg'
    : '/eds/img/icons/checkmark-circle-outline.svg';
}

export default class JourneyCards extends LitElement {
  static properties = {
    toDoCards: { type: Array },
    completedCards: { type: Array },
    analyticsCompletedCardCount: { state: true },
    segment: { type: String },
    loading: { state: true },
    loadError: { state: true },
    tab: { type: Number },
    segmentTotalCards: { type: Number },
    cardStates: { state: true },
    blockData: { type: Object },
  };

  constructor() {
    super();
    this.toDoCards = [];
    this.completedCards = [];
    this.analyticsCompletedCardCount = 0;
    this.actionQueue = Promise.resolve();
    this.refreshPromise = null;
    this.refreshVersion = 0;
    this.loading = true;
    this.loadError = false;
    this.tab = 0;
    this.cardStates = new Map();
    this.blockData = {};
    this.segmentTotalCards = 0;
  }

  willUpdate(changedProperties) {
    if (this.tab === 1 && this.completedCardCount === 0) this.tab = 0;
    if (changedProperties.has('toDoCards') || changedProperties.has('tab')) {
      this.syncCardStates();
    }
  }

  firstUpdated() {
    this.refreshPromise = this.loadCardData();
  }

  // eslint-disable-next-line class-methods-use-this
  refreshState() {
    return refreshPartnerUserState();
  }

  calculateCardData() {
    return calculateCardData(this.segment);
  }

  // eslint-disable-next-line class-methods-use-this
  async handleUserAction(cardId, action) {
    const result = await updateDxpState(
      action === 'complete' ? 'cardCompleted' : 'cardUndo',
      { cards: [Number(cardId)] },
    );
    return !!result?.success;
  }

  async loadCardData({ refresh = false } = {}) {
    try {
      await this.updateComplete;
      if (refresh) await this.actionQueue;
      const [result] = await Promise.all([
        refresh ? this.refreshState() : null,
        import(`${miloLibs}/features/spectrum-web-components/dist/theme.js`),
        import(`${miloLibs}/features/spectrum-web-components/dist/button.js`),
        import(`${miloLibs}/features/spectrum-web-components/dist/button-group.js`),
      ]);
      if (refresh && !result?.success) {
        throw result?.error || new Error(result?.errorText || 'Unable to refresh partner user state');
      }
      const { todoCards, completedCards } = this.calculateCardData();
      this.toDoCards = todoCards;
      this.completedCards = completedCards;
      this.analyticsCompletedCardCount = completedCards.length;
      this.cardStates = new Map();
      if (todoCards.length === 0) this.remove();
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Unable to load journey cards:', error);
      this.loadError = true;
    } finally {
      this.loading = false;
      this.refreshPromise = null;
    }
  }

  createRenderRoot() {
    return this;
  }

  refreshCards() {
    if (this.refreshPromise) return this.refreshPromise;
    this.loading = true;
    this.loadError = false;
    this.refreshVersion += 1;
    this.refreshPromise = this.loadCardData({ refresh: true });
    return this.refreshPromise;
  }

  syncCardStates() {
    const nextStates = new Map();
    this.toDoCards.forEach((card, index) => {
      nextStates.set(card.id, this.cardStates.get(card.id) || {
        action: 'complete',
        disabled: false,
        recommended: index === 0 && this.tab === 0,
      });
    });
    this.cardStates = nextStates;
  }

  get completedCardCount() {
    return this.completedCards.filter((card) => !card.neverCompletesCard).length;
  }

  updateAnalyticsCompletedCardCount() {
    this.analyticsCompletedCardCount = getCurrentJourneyCompletedCards({
      segment: this.segment,
      completedCardIds: getCompletedJourneyCardIds(),
    }).length;
  }

  setTab(number) {
    if (number === 1 && this.completedCardCount === 0) return;
    this.tab = number;
  }

  getButtonLabel(action, tab, neverCompletesCard = false) {
    if (neverCompletesCard) {
      return action === 'complete' ? this.blockData?.localizedText['{{mark-seen}}'] : this.blockData?.localizedText['{{undo}}'];
    }
    if (action === 'undo') {
      return this.blockData?.localizedText['{{undo}}'];
    }
    if (tab === 0 && action === 'complete') {
      return this.blockData?.localizedText['{{mark-complete}}'];
    }
    if (tab === 0 && action === 'open') {
      return this.blockData?.localizedText['{{open}}'];
    }
    if (tab === 1 && action === 'open') {
      return this.blockData?.localizedText['{{revisit-task}}'];
    }
    return '';
  }

  setCardState(cardId, nextState) {
    const next = new Map(this.cardStates);
    next.set(cardId, nextState);
    this.cardStates = next;
  }

  async handleToggle(card, event) {
    event.preventDefault();
    event.stopPropagation();
    const state = this.cardStates.get(card.id);
    if (!state || state.disabled) return;

    const currentAction = state.action;
    const nextAction = currentAction === 'complete' ? 'undo' : 'complete';
    const { refreshVersion } = this;

    this.setCardState(card.id, { ...state, disabled: true });

    this.actionQueue = this.actionQueue.then(async () => {
      try {
        const success = await this.handleUserAction(Number(card.id), currentAction);
        if (refreshVersion !== this.refreshVersion) return;
        this.updateAnalyticsCompletedCardCount();
        if (!success) {
          this.setCardState(card.id, { ...state, disabled: false });
          this.loadError = true;
          return;
        }
        const nextState = { ...state, action: nextAction, disabled: false };
        this.setCardState(card.id, nextState);
      } catch (error) {
        if (refreshVersion !== this.refreshVersion) return;
        // eslint-disable-next-line no-console
        console.error('Unable to update journey card:', error);
        this.setCardState(card.id, { ...state, disabled: false });
        this.loadError = true;
      } finally {
        await this.updateComplete;
      }
    }).catch((error) => {
      // eslint-disable-next-line no-console
      console.error('Unexpected action queue error:', error);
      this.loadError = true;
    });
    await this.actionQueue;
  }

  renderCard(card, index, tab) {
    const state = tab === 0 ? this.cardStates.get(card.id) : { completed: true };
    const actionLink = getUpdatedHref(card.actionLink || '#');
    const trackingTitle = processTrackingLabels(card.title ?? '');

    return html`
      <div
        class="journey-card ${state.recommended && (!card.neverCompletesCard || !card.completed) ? 'recommended' : ''} ${state.completed ? 'completed' : ''}"
        daa-lh="Journey card | ${card.id} | ${trackingTitle}"
      >
        <div class="foreground">
          <div class="body-s">
            ${state.recommended && (!card.neverCompletesCard || !card.completed) ? html`<p class="detail-m">${this.blockData.localizedText['{{suggested-next}}']}</p>` : ''}
            ${tab === 1 ? html`<p class="detail-m"><img
              class="journey-card-toggle-icon"
              src="/eds/img/icons/checkmark-circle-outline-green.svg"
              alt=""
              aria-hidden="true"
              width="18"
              height="18"
            /> ${this.blockData.localizedText['{{completed}}']}</p>` : ''}
            <h3 class="heading-l">${card.title}</h3>
            <p class="body-s">${card.description}</p>
          </div>
        </div>
        <div class="card-footer">
          <div class="body-s action-area">
            <a
              class="open-task-link con-button outline fill"
              href="${actionLink}"
              target="_blank"
              rel="noopener"
              daa-ll="${processTrackingLabels(this.getButtonLabel('open', tab))}"
            ><span class="btn-content">
                ${this.getButtonLabel('open', tab)} <img
                  class="journey-card-btn-icon open-task-icon"
                  src="/eds/img/icons/open-task-arrow.svg"
                  alt=""
                  aria-hidden="true"
                  width="14"
                  height="14"
                /></span></a>
            ${tab === 0 && (!card.neverCompletesCard || !card.completed) ? html`
              <sp-theme theme="spectrum" color="light" scale="medium">
                <sp-button
                  class="journey-card-toggle"
                  variant="secondary"
                  size="m"
                  ?disabled="${state.disabled}"
                  aria-disabled="${state.disabled}"
                  daa-ll="${processTrackingLabels(this.getButtonLabel(state.action, tab, card.neverCompletesCard))}"
                  @click="${(event) => this.handleToggle(card, event)}"
                >  <span class="btn-content">
                  <img
                    class="journey-card-btn-icon"
                    src="${getToggleIconSrc(state.action)}"
                    alt=""
                    aria-hidden="true"
                    width="18"
                    height="18"
                  /> ${this.getButtonLabel(state.action, tab, card.neverCompletesCard)}</span></sp-button>
              </sp-theme>
            ` : ''}
          </div>
        </div>
      </div>
    `;
    /* eslint-enable indent */
  }

  // eslint-disable-next-line class-methods-use-this
  renderHeader() {
    return html`
      <div class="journey-tabs">
          <sp-theme theme="spectrum" color="light" scale="medium">
            <sp-button-group size="l">
              <sp-button daa-ll="Journey tab | to do"  variant="${this.tab === 0 ? 'primary' : 'secondary'}" size="l" class="journey-board-tab-btn" @click="${() => this.setTab(0)}" aria-label="${this.blockData.localizedText['{{to-do}}']}">
                ${this.blockData.localizedText['{{to-do}}']}</sp-button>
              <sp-button daa-ll="Journey tab | completed" variant="${this.tab === 1 ? 'primary' : 'secondary'}" size="l" class="journey-board-tab-btn" ?disabled="${this.completedCardCount === 0}" aria-disabled="${this.completedCardCount === 0}" @click="${() => this.setTab(1)}" aria-label="${this.blockData.localizedText['{{completed}}']}">
                ${this.blockData.localizedText['{{completed}}']} (${this.completedCardCount})</sp-button>
            </sp-button-group>
          </sp-theme>
        </div>
    `;
  }

  render() {
    if (this.loading) {
      return html`
        <div class="journey-board-status loading" role="status" aria-live="polite" aria-busy="true"  daa-lh="Journey board | loading">
          <div class="journey-loader" aria-hidden="true">
            <span class="journey-loader-step"></span>
            <span class="journey-loader-step"></span>
            <span class="journey-loader-step"></span>
          </div>
          <p class="journey-loading-text">${this.blockData.localizedText[
    this.toDoCards.length || this.completedCards.length
      ? '{{refreshing-cards}}' : '{{loading-cards}}'
  ]}</p>
        </div>
      `;
    }
    if (this.loadError) {
      return html`
        <div class="journey-board-status" daa-lh="Journey board | load error">
          <div role="alert">
            <h3 class="heading-l">${this.blockData.localizedText['{{cards-load-error-title}}']}</h3>
            <p class="body-s">${this.blockData.localizedText['{{cards-load-error}}']}</p>
          </div>
          <button class="con-button outline fill journey-board-refresh" type="button" @click="${this.refreshCards}" daa-ll="Journey board | refresh cards">
            <span class="btn-content">
              ${this.blockData.localizedText['{{refresh-cards}}']}
              <img class="journey-card-btn-icon open-task-icon" src="/eds/img/icons/open-task-arrow.svg" alt="" aria-hidden="true" width="14" height="14" />
            </span>
          </button>
        </div>
      `;
    }
    return html`
      ${this.renderHeader()}
      ${this.tab === 0
    ? html`<div class="journey-board" daa-ll="Journey board | ${processTrackingLabels(this.segment)} | total cards: ${this.segmentTotalCards} | completed cards: ${this.analyticsCompletedCardCount}">
        ${repeat(
    this.toDoCards,
    (card) => card.id,
    (card, index) => this.renderCard(card, index, 0),
  )}
      </div>` : html`<div class="journey-board" daa-ll="Journey board completed cards | ${processTrackingLabels(this.segment)} | total cards: ${this.segmentTotalCards} | completed cards: ${this.analyticsCompletedCardCount}">
        ${repeat(
    this.completedCards,
    (card) => card.id,
    (card, index) => {
      if (!card.neverCompletesCard) return this.renderCard(card, index, 1);
      return undefined;
    },
  )}
      </div>`}
    `;
  }
}

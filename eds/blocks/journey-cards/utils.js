/* eslint-disable import/extensions */
import { getPartnerUserState } from '../../scripts/utils.js';
import allCards from './data/allCards.json' with { type: 'json' };
import segmentPaths from './data/segmentPaths.json' with { type: 'json' };

export const MAX_VISIBLE_JOURNEY_CARDS = 9;
export const JOURNEY_CARD_DETAILS = allCards;
export const JOURNEY_PATHS = segmentPaths;
export function normalizeJourneyCardIds(value) {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new Error(`Invalid journey card ids provided: ${value}`);
  }

  return [...new Set(value.map((cardId) => {
    if (typeof cardId !== 'number' || !Number.isInteger(cardId)) {
      throw new Error(`Journey card ids must be numbers. Received: ${cardId}`);
    }
    return cardId;
  }))];
}

export function getJourneyPathForSegment(segment, paths = JOURNEY_PATHS) {
  if (paths[segment]) return paths[segment];
  return null;
}

export function getCompletedJourneyCardIds(userState = getPartnerUserState()) {
  if (!userState) return [];

  const { completedCards } = userState || {};
  if (completedCards === undefined || completedCards === null) return [];
  if (!Array.isArray(completedCards)) {
    throw new Error('Invalid partner_user_state.completedCards: expected an array of numbers.');
  }

  return normalizeJourneyCardIds(completedCards);
}

export function getCurrentJourneyCompletedCards({
  segment,
  completedCardIds,
  paths = JOURNEY_PATHS,
  cardDetails = JOURNEY_CARD_DETAILS,
} = {}) {
  const path = getJourneyPathForSegment(segment, paths);
  if (!path) return [];
  const completedCardsDetails = [];
  completedCardIds.forEach((cardId) => {
    const cardPathData = path.filter((journeyCard) => journeyCard.id === cardId)[0];
    const cardData = cardDetails[cardId];
    if (!cardPathData) return;
    if (cardPathData.neverCompletes) {
      cardData.neverCompletesCard = true;
    }
    completedCardsDetails.push(cardData);
  });
  return completedCardsDetails;
}
function getOptionalBranchIds(path, completedCardIds) {
  const seenConditions = new Set();
  const optionalBranchIds = new Set();

  path.forEach((card) => {
    if (card.condition == null || completedCardIds.has(card.id)) return;

    const conditionId = Number(card.condition);

    if (seenConditions.has(conditionId)) {
      optionalBranchIds.add(card.id);
    }

    seenConditions.add(conditionId);
  });

  return optionalBranchIds;
}

function getStartedJourneyCardIds(path, completedCardIds) {
  const startedCardIds = new Set(path.filter((card) => completedCardIds.has(card.id))
    .map((card) => card.id));
  let previousSize;
  do {
    previousSize = startedCardIds.size;
    path.forEach((card) => {
      if (card.condition == null) return;
      const parentId = Number(card.condition);
      if (startedCardIds.has(card.id) || startedCardIds.has(parentId)) {
        startedCardIds.add(card.id);
        startedCardIds.add(parentId);
      }
    });
  } while (startedCardIds.size !== previousSize);
  return startedCardIds;
}

export function getCurrentJourneyToDoCards({
  segment,
  completedCardIds,
  maxCards = MAX_VISIBLE_JOURNEY_CARDS,
  paths = JOURNEY_PATHS,
  cardDetails = JOURNEY_CARD_DETAILS,
} = {}) {
  const path = getJourneyPathForSegment(segment, paths);
  if (!path) return [];

  const optionalBranchIds = getOptionalBranchIds(path, completedCardIds);
  const eligibleCards = [];
  const completedFallbackCards = [];
  path.forEach((journeyCard) => {
    const detail = cardDetails[journeyCard.id];
    if (!detail) return;

    const conditionKey = journeyCard.condition !== null && journeyCard.condition !== undefined
      ? Number(journeyCard.condition)
      : null;
    const conditionMet = !journeyCard.condition || completedCardIds.has(conditionKey);
    const cardCompleted = completedCardIds.has(journeyCard.id);

    if (journeyCard.neverCompletes && cardCompleted) {
      completedFallbackCards.push({
        ...detail,
        neverCompletesCard: true,
        completed: true,
      });
      return;
    }

    if (conditionMet && !cardCompleted) {
      eligibleCards.push({
        ...detail,
        optional: optionalBranchIds.has(journeyCard.id),
        neverCompletesCard: journeyCard.neverCompletes,
      });
    }
  });

  const requiredCards = eligibleCards.filter((card) => !card.optional);
  const optionalCards = eligibleCards.filter((card) => card.optional);
  const selectedCards = new Set(
    [...requiredCards, ...optionalCards].slice(0, maxCards),
  );
  const startedJourneyCardIds = getStartedJourneyCardIds(path, completedCardIds);

  // Optional branches may replace later unstarted journeys, but not started journeys.
  eligibleCards.forEach((card, index) => {
    if (!card.optional || selectedCards.has(card)) return;
    const replacement = eligibleCards.slice(index + 1).reverse().find((candidate) => (
      selectedCards.has(candidate) && !startedJourneyCardIds.has(candidate.id)
    ));
    if (!replacement) return;
    selectedCards.delete(replacement);
    selectedCards.add(card);
  });

  const visibleCards = eligibleCards
    .filter((card) => selectedCards.has(card))
    .map((card) => card);

  return [
    ...visibleCards,
    ...completedFallbackCards,
  ].slice(0, maxCards);
}

export function calculateCardData(segment) {
  const completedCardIds = new Set(getCompletedJourneyCardIds());
  return {
    todoCards: getCurrentJourneyToDoCards({ segment, completedCardIds }),
    completedCards: getCurrentJourneyCompletedCards({ segment, completedCardIds }),
  };
}

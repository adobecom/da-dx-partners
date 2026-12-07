/*
 * Copyright 2022 Adobe. All rights reserved.
 * This file is licensed to you under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License. You may obtain a copy
 * of the License at http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
 * OF ANY KIND, either express or implied. See the License for the specific language
 * governing permissions and limitations under the License.
 */
import { DX_PROGRAM_TYPE, DX_SPECIAL_STATE, DX_ACCOUNT_NAME_MAPPING } from '../blocks/utils/dxConstants.js';

const PARTNER_ERROR_REDIRECTS_COUNT_COOKIE = 'partner_redirects_count';
const MAX_PARTNER_ERROR_REDIRECTS_COUNT = 3;
const dxpRegions = ['australia-and-new-zealand', 'europe', 'latin-america', 'north-america', 'china', 'hong-kong', 'india', 'japan', 'korea', 'south-east-asia', 'uk'];
export const PARTNER_LOGIN_QUERY = 'partnerLogin';
export const CAAS_TAGS_URL = 'https://www.adobe.com/chimera-api/tags';
export const SHOW_NEXT_POPUP = 'dxp:showNextPopup';
export const PARTNER_AGREEMENT_POPUP = 'dxp:partnerAgreement';
export const PORTAL_MESSAGING_POPUP = 'dxp:portalMessaging';
export const CERTIFICATION_POPUP = 'dxp:certificationExpires';
export const NEXT_POPUP_PLACEHOLDER = 'dxp:nextPopupPlaceholder';
export const PARTNER_USER_STATE_COOKIE = 'partner_user_state';
export const PARTNER_ACCOUNT_STATE_COOKIE = 'partner_account_state';

const EDS_PROD_ORIGIN = 'https://partners.adobe.com';
const EDS_STAGE_ORIGIN = 'https://partners.stage.adobe.com';
const PROD_AEM_AUTHOR_HOST = 'dx-partner-author.prod.corp.adobe.com';
const AEM_LOCAL_PORTS = ['4502', '7502'];

export function isAemAuthorHost(origin) {
  if (origin.endsWith('.corp.adobe.com')) return true;
  const { hostname, port } = new URL(origin);
  return hostname === 'localhost' && AEM_LOCAL_PORTS.includes(port);
}

// Rebases absolute `/eds/...` paths to the real EDS origin on AEM author hosts.
// dev02, qa01, stage2, localhost on the AEM author ports 4502/7502 get the stage EDS site.
export function getEdsOrigin(location = window.location) {
  const { origin, hostname } = location;
  if (!isAemAuthorHost(origin)) return '';
  return hostname === PROD_AEM_AUTHOR_HOST ? EDS_PROD_ORIGIN : EDS_STAGE_ORIGIN;
}

export function getCaasTagsUrl(location = window.location) {
  const urlObj = new URL(CAAS_TAGS_URL);

  if (urlObj.hostname !== location.hostname && !urlObj.searchParams.has('s')) {
    urlObj.searchParams.set('s', location.host);
  }
  return urlObj.toString();
}
/**
 * The decision engine for where to get Milo's libs from.
 */
export const [setLibs, getLibs] = (() => {
  let libs;
  return [
    (prodLibs, location) => {
      libs = (() => {
        const { hostname, search, origin } = location || window.location;
        if (isAemAuthorHost(origin)) {
          return EDS_PROD_ORIGIN + prodLibs;
        }
        if (origin.endsWith('adobe.com')) {
          return origin + prodLibs;
        }
        const partnerBranch = hostname.startsWith('main') ? 'main' : 'stage';
        const branch = new URLSearchParams(search).get('milolibs') || partnerBranch;
        if (!/^[a-zA-Z0-9_-]+$/.test(branch)) throw new Error('Invalid branch name.');
        if (branch === 'local') return 'http://localhost:6456/libs';
        return branch.includes('--') ? `https://${branch}.aem.live/libs` : `https://${branch}--milo--adobecom.aem.live/libs`;
      })();
      return libs;
    }, () => libs,
  ];
})();

export const prodHosts = [
  'main--da-dx-partners--adobecom.aem.page',
  'main--da-dx-partners--adobecom.aem.live',
  'partners.adobe.com',
  'partnerspreview.adobe.com',
];

/*
 * ------------------------------------------------------------
 * Edit above at your own risk.
 *
 * Note: This file should have no self-invoking functions.
 * ------------------------------------------------------------
 */
export function optimizeImageUrl(imageUrl) {
  const imagePath = imageUrl.toString();
  if (imagePath.includes('media_')
    && (imagePath.includes('/digitalexperience/')
      || imagePath.includes('business.adobe.com')
      || imagePath.includes('business.stage.adobe.com'))) {
    const optimizedUrl = new URL(imageUrl);
    optimizedUrl.searchParams.set('width', '400');
    optimizedUrl.searchParams.set('format', 'webp');
    optimizedUrl.searchParams.set('optimize', 'small');
    return optimizedUrl;
  }
  return imageUrl;
}

export function formatDate(cardDate, locale = 'en-US', isEventCard = false) {
  if (!cardDate) return;

  const dateObject = new Date(cardDate);

  const formattedDate = dateObject.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  // eslint-disable-next-line consistent-return
  if (!isEventCard) return formattedDate;

  const formattedTime = dateObject.toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });

  // eslint-disable-next-line consistent-return
  return `${formattedDate} | ${formattedTime}`;
}

export function getLocale(locales, pathname = window.location.pathname) {
  if (!locales) {
    return { ietf: 'en-US', tk: 'hah7vzn.css', prefix: '' };
  }
  const LANGSTORE = 'langstore';
  const split = pathname.split('/');
  const localeString = split[1];
  const locale = locales[localeString] || locales[''];
  if (localeString === LANGSTORE) {
    locale.prefix = `/${localeString}/${split[2]}`;
    if (
      Object.values(locales)
        .find((loc) => loc.ietf?.startsWith(split[2]))?.dir === 'rtl'
    ) locale.dir = 'rtl';
    return locale;
  }
  const isUS = locale.ietf === 'en-US';
  locale.prefix = isUS ? '' : `/${localeString}`;
  locale.region = isUS ? 'us' : localeString.split('_')[0];
  return locale;
}

function preload(url) {
  const preloadLink = document.createElement('link');
  preloadLink.rel = 'preload';
  preloadLink.as = 'fetch';
  preloadLink.crossOrigin = true;
  preloadLink.href = url;
  document.head.appendChild(preloadLink);
}

function preloadPlaceholders(locale) {
  const placeholderUrl = `${locale.prefix}/eds/partners-shared/placeholders.json`;
  preload(placeholderUrl);
}

function preloadLit(miloLibs) {
  const preloadLink = document.createElement('link');
  preloadLink.rel = 'modulepreload';
  preloadLink.crossOrigin = true;
  preloadLink.href = `${miloLibs}/deps/lit-all.min.js`;
  document.head.appendChild(preloadLink);
}

export function getProgramType(path) {
  switch (true) {
    case /\/(digitalexperience|digitalexperience-assets|eds|directory|join|self-service-forms\/definition)\//.test(path) || /^\/(directory|join|)$/.test(path): return DX_PROGRAM_TYPE;
    case /channelpartners/.test(path): return 'cpp';
    case /channelpartnerassets/.test(path): return 'cpp';
    default: return '';
  }
}

export function getProgramHomePage(path) {
  const programType = getProgramType(path);
  switch (programType) {
    case DX_PROGRAM_TYPE:
      return '/digitalexperience/';
    case 'cpp':
      return '/channelpartners/';
    default:
      return '';
  }
}

export function getCurrentProgramType() {
  return getProgramType(window.location.pathname);
}
export function getCookieValue(key) {
  const cookies = document.cookie.split(';').map((cookie) => cookie.trim());
  const cookie = cookies.find((el) => el.startsWith(`${key}=`));
  return cookie?.substring((`${key}=`).length);
}
export function getPartnerCookieObject(programType) {
  const partnerDataCookie = getCookieValue('partner_data');
  const partnerInfoCookie = getCookieValue('partner_info');

  const partnerDataObj = partnerDataCookie ? JSON.parse(decodeURIComponent(partnerDataCookie)) : {};
  const partnerInfoObj = partnerInfoCookie ? JSON.parse(decodeURIComponent(partnerInfoCookie)) : {};

  const programKey = programType.toUpperCase();
  const portalData = {
    ...(partnerDataObj?.[programKey] ?? {}),
    ...partnerInfoObj,
  };

  return portalData;
}
export function getPartnerCookieValue(key, programType = DX_PROGRAM_TYPE) {
  try {
    const type = programType || getCurrentProgramType();
    const portalData = getPartnerCookieObject(type);
    const lowercasedPortalData = JSON.parse(
      JSON.stringify(portalData).toLowerCase(),
    );
    return lowercasedPortalData?.[key] || '';
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error parsing partner data object:', error);
    // eslint-disable-next-line consistent-return
    return '';
  }
}

function extractTableCollectionTags(el) {
  const tableCollectionTags = [];
  Array.from(el.children).forEach((row) => {
    const cols = Array.from(row.children);
    const rowTitle = cols[0].textContent.trim().toLowerCase().replace(/ /g, '-');
    const colsContent = cols.slice(1);
    if (rowTitle === 'collection-tags') {
      const [collectionTagsEl] = colsContent;
      const collectionTags = Array.from(collectionTagsEl.querySelectorAll('li'), (li) => (li.textContent ? `"${li.textContent.trim().toLowerCase()}"` : ''));
      tableCollectionTags.push(collectionTags);
    }
  });

  return tableCollectionTags;
}

function getPartnerLevelParams(portal) {
  const partnerLevel = getPartnerCookieValue('level', portal);
  const partnerTagBase = 'caas:adobe-partners/px/partner-level/';

  const partnerLevels = ['gold', 'silver', 'platinum', 'community'];

  // Build the NOT conditions for all partner levels (excluding the target one)
  const notConditions = partnerLevels
    .map((level) => `NOT+"${partnerTagBase}${level}"`)
    .join('+AND+');

  if (partnerLevel) {
    return `("${partnerTagBase}${partnerLevel}"+OR+(${notConditions}))`;
  }
  return `(${notConditions})`;
}

export function getUserRegionParams(portal) {
  const userRegion = getPartnerCookieValue('region', portal);
  if (!userRegion) {
    return null;
  }
  const regionTagBase = 'caas:adobe-partners/px/region/';

  // Build the NOT conditions for all regions (excluding the target one)
  const notConditions = dxpRegions
    .map((region) => `NOT+"${regionTagBase}${region}"`)
    .join('+AND+');

  return `("${regionTagBase}${userRegion}"+OR+(${notConditions}))`;
}

function checkForQaContent(el) {
  if (!el.children) return false;

  // Iterating backward because we expect 'qa-content' to be in the last rows.
  // eslint-disable-next-line no-plusplus
  for (let i = el.children.length - 1; i >= 0; i--) {
    const row = el.children[i];

    const rowTitle = row.children[0]?.innerText?.trim().toLowerCase().replace(/ /g, '-');
    if (rowTitle?.includes('qa-content')) {
      return true;
    }
  }

  return false;
}

function getComplexQueryParams(el) {
  const tableTags = extractTableCollectionTags(el);

  const groupedTagExpressions = tableTags
    .filter((group) => group.length)
    .map((group) => `(${group.join('+AND+')})`);
  let fullQuery = '';
  if (groupedTagExpressions.length) {
    fullQuery = `(${groupedTagExpressions.join('+OR+')})`;
  }

  const qaContentTag = '"caas:adobe-partners/qa-content"';
  if (!checkForQaContent(el)) {
    fullQuery += `${fullQuery.length > 0 ? '+AND+' : ''}(+NOT+${qaContentTag})`;
  }

  const partnerLevelParams = getPartnerLevelParams(DX_PROGRAM_TYPE);
  if (partnerLevelParams) fullQuery += `${fullQuery.length > 0 ? '+AND+' : ''}${partnerLevelParams}`;

  const regionParm = getUserRegionParams(DX_PROGRAM_TYPE);
  if (regionParm) fullQuery += `${fullQuery.length > 0 ? '+AND+' : ''}${regionParm}`;

  return fullQuery;
}

export function getPartnerStateCookieObject(cookieName) {
  try {
    const programType = getCurrentProgramType();
    const cookieValue = getCookieValue(cookieName);
    if (!cookieValue) return null;

    const stateByProgram = JSON.parse(decodeURIComponent(cookieValue));
    const programState = stateByProgram?.[programType.toUpperCase()];

    if (!programState || typeof programState !== 'object' || Array.isArray(programState)) {
      return null;
    }

    return programState;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`Error parsing ${cookieName}:`, error);
    return null;
  }
}

export function getPartnerUserState() {
  return getPartnerStateCookieObject(PARTNER_USER_STATE_COOKIE);
}

export function getPartnerAccountState() {
  return getPartnerStateCookieObject(PARTNER_ACCOUNT_STATE_COOKIE);
}

export function hasPartnerAccountStateProperty(key) {
  const accountState = getPartnerAccountState();
  if (!accountState) return false;
  return Object.prototype.hasOwnProperty.call(accountState, key);
}

export function hasPartnerUserStateProperty(key) {
  const userState = getPartnerUserState();
  if (!userState) return false;
  return Object.prototype.hasOwnProperty.call(userState, key);
}

export function hasSalesCenterAccess() {
  return getPartnerCookieValue('salescenteraccess');
}

export function isAdminUser() {
  const { isAdmin } = getPartnerCookieObject(getCurrentProgramType());
  return !!isAdmin;
}

export function isMember() {
  return getPartnerCookieObject(getCurrentProgramType())?.status === 'MEMBER';
}

export function hasPartnerAccountStateCalendly() {
  if (!isMember()) return false;
  return hasPartnerAccountStateProperty('calendly');
}

export function isAdobeAccount() {
  if (!isMember()) return false;
  return getPartnerCookieObject(getCurrentProgramType())?.email?.endsWith('@adobe.com');
}

export function matchesAccountNameMapping(key) {
  if (!isMember()) return false;
  const accountName = getPartnerCookieValue('accountname').trim();
  if (!accountName) return false;
  return (DX_ACCOUNT_NAME_MAPPING[key] ?? [])
    .some((name) => name.trim().toLowerCase() === accountName);
}

export function isPartnerNewlyRegistered() {
  if (!isMember()) return false;

  const createdDate = getPartnerCookieValue('createddate');

  const newestCreatedDate = new Date(createdDate);
  const now = new Date();

  const differenceInMilliseconds = now - newestCreatedDate;
  const differenceInDays = Math.abs(differenceInMilliseconds) / (1000 * 60 * 60 * 24);

  return differenceInMilliseconds > 0 && differenceInDays < 31;
}

export function isPartnerNewlyApproved() {
  if (!isMember()) return false;
  const firstApproveDate = getPartnerCookieValue('newlyapproveddate');

  if (!firstApproveDate) return false;

  const approveDate = new Date(firstApproveDate);
  const now = new Date();

  const differenceInMilliseconds = now - approveDate;
  const differenceInDays = Math.abs(differenceInMilliseconds) / (1000 * 60 * 60 * 24);
  return differenceInMilliseconds > 0 && differenceInDays < 31;
}

export function partnerIsSignedIn() {
  return getCookieValue('partner_data');
}

export function signedInNonMember() {
  return partnerIsSignedIn() && !isMember();
}

export function partnerCookieContainsValue(key, value) {
  const cookieValue = getPartnerCookieValue(key);
  if (!cookieValue) return false;
  return cookieValue.includes(value.toLowerCase());
}

export const PAB_SEGMENT_VALUES = {
  'partner-pab-value-americas': 'value - americas',
  'partner-pab-value-emea': 'value - emea',
  'partner-pab-value-japac': 'value - japac',
  'partner-pab-partners-by-design-americas': 'partners by design - americas',
  'partner-pab-partners-by-design-emea': 'partners by design - emea',
  'partner-pab-partners-by-design-japac': 'partners by design - japac',
  'partner-pab-readiness-americas': 'readiness - americas',
  'partner-pab-readiness-emea': 'readiness - emea',
  'partner-pab-readiness-japac': 'readiness - japac',
  'partner-pab-economics-americas': 'economics - americas',
  'partner-pab-economics-emea': 'economics - emea',
  'partner-pab-economics-japac': 'economics - japac',
  'partner-pab-scale-americas': 'scale - americas',
  'partner-pab-scale-emea': 'scale - emea',
  'partner-pab-scale-japac': 'scale - japac',
};

export const PAB_SEGMENTS = Object.keys(PAB_SEGMENT_VALUES);
export const PAB_REGION_SEGMENTS = ['partner-pab-americas', 'partner-pab-emea', 'partner-pab-japac'];

function normalizePabValue(value) {
  return String(value).trim().toLowerCase().replace(/\s+/g, ' ');
}

// Workstream values are formatted as "Workstream - Region", e.g. "Value - Americas".
function getPabValueRegion(value) {
  return value.split(' - ').pop();
}

export function matchesPabConditions(conditions) {
  const normalizedConditions = conditions.map((condition) => normalizePabValue(condition));
  const parentConditions = normalizedConditions.filter((condition) => PAB_REGION_SEGMENTS.includes(condition));
  const childConditions = normalizedConditions.filter((condition) => PAB_SEGMENT_VALUES[condition]);

  // Invalid/typo PAB tags (not matching any known segment) are treated as no PAB condition.
  if (!parentConditions.length && !childConditions.length) return true;

  // TEMP TEST ONLY - remove before merging. Hardcoded mock, ignoring real cookie data.
  const pabWorkstreams = ['Value - Americas', 'Readiness - EMEA'];
  if (!Array.isArray(pabWorkstreams)) return false;

  const normalizedWorkstreams = pabWorkstreams.map((value) => normalizePabValue(value));

  if (parentConditions.length) {
    const workstreamRegions = normalizedWorkstreams.map((value) => getPabValueRegion(value));
    return parentConditions.some((condition) => {
      const region = condition.replace('partner-pab-', '');
      return workstreamRegions.includes(region);
    });
  }

  return childConditions.every((condition) => normalizedWorkstreams.includes(PAB_SEGMENT_VALUES[condition]));
}

export function isAccountLocked() {
  if (!partnerIsSignedIn()) return false;
  return partnerCookieContainsValue('specialstate', DX_SPECIAL_STATE.LOCKED)
    || partnerCookieContainsValue('specialstate', DX_SPECIAL_STATE.LOCKED_COMPLIANCE_PAST)
    || partnerCookieContainsValue('specialstate', DX_SPECIAL_STATE.LOCKED_PAYMENT_FUTURE);
}

export function getDaysUntilComplianceExpiration() {
  if (!partnerIsSignedIn()) return null;

  const expirationTimestamp = getPartnerCookieValue('complianceexpirydate');
  if (!expirationTimestamp) return null;

  const expirationDate = new Date(Number(expirationTimestamp));
  const now = new Date();

  const differenceInMilliseconds = expirationDate - now;
  if (differenceInMilliseconds < 0) return null;

  return Math.ceil(differenceInMilliseconds / (1000 * 60 * 60 * 24));
}

export function isBctqExpiring(renewalNoticeDays) {
  const daysRemaining = getDaysUntilComplianceExpiration();
  const status = getPartnerCookieValue('status');
  return daysRemaining !== null && daysRemaining <= renewalNoticeDays && status !== 'locked';
}

export function getDaysFromRegistration() {
  if (!partnerIsSignedIn()) return null;

  const createdDate = getPartnerCookieValue('createddate');
  if (!createdDate) return null;

  const registrationDate = new Date(createdDate);
  const now = new Date();

  const differenceInMilliseconds = now - registrationDate;
  if (differenceInMilliseconds < 0) return null;

  return differenceInMilliseconds / (1000 * 60 * 60 * 24);
}

export function isReturningUser(daysNumber) {
  const days = getDaysFromRegistration();
  if (days === null) return false;
  const upperDaysLimit = daysNumber + 1;
  const lowerDaysLimit = upperDaysLimit - 30;
  return days >= lowerDaysLimit && days < upperDaysLimit;
}

function isDxpMember() {
  return getPartnerCookieValue('status', 'dxp') === 'member';
}

export function getNodesByXPath(query, context = document) {
  const nodes = [];
  if (!context) {
    return nodes;
  }
  const xpathResult = document.evaluate(query, context, null, XPathResult.ANY_TYPE);
  let current = xpathResult?.iterateNext();
  while (current) {
    nodes.push(current);
    current = xpathResult.iterateNext();
  }
  return nodes;
}

export function deleteCookieValue(key) {
  document.cookie = `${key}=; Path=/; Max-Age=0;`;
}

export function getMetadataContent(name) {
  return document.querySelector(`meta[name="${name}"]`)?.content;
}

export function redirectLoggedinPartner(win = window) {
  if (!isMember() || getMetadataContent('adobe-loggedin-no-redirect')) return;
  const partnerErrorRedirectsCount = getCookieValue(PARTNER_ERROR_REDIRECTS_COUNT_COOKIE);
  if (partnerErrorRedirectsCount) {
    const count = Number(partnerErrorRedirectsCount);
    if (count && Number.isInteger(count) && count >= MAX_PARTNER_ERROR_REDIRECTS_COUNT) {
      deleteCookieValue(PARTNER_ERROR_REDIRECTS_COUNT_COOKIE);
      return;
    }
  }
  const target = getMetadataContent('adobe-target-after-login');
  if (!target || target === 'NONE') return;
  document.body.style.display = 'none';
  win.location.assign(target);
}
export function updateIMSConfig() {
  window.dxpImsReady = null;
  const isSignedIn = partnerIsSignedIn();
  const imsReady = setInterval(() => {
    if (!window.adobeIMS) return;
    if (isSignedIn && !window.adobeIMS.isSignedInUser()) return;
    clearInterval(imsReady);
    let target;
    const partnerLogin = !window.adobeIMS.isSignedInUser();
    if (partnerLogin) {
      target = getMetadataContent('adobe-target-after-login');
    } else {
      target = getMetadataContent('adobe-target-after-logout') ?? getProgramHomePage(window.location.pathname);
    }

    const targetUrl = new URL(window.location.href);
    // eslint-disable-next-line chai-friendly/no-unused-expressions
    partnerLogin && targetUrl.searchParams.set(PARTNER_LOGIN_QUERY, true);
    if (target && target !== 'NONE') {
      targetUrl.pathname = target;

      if (!partnerLogin) {
        targetUrl.search = '';
      }
    }

    window.adobeIMS.adobeIdData.redirect_uri = targetUrl.toString();
    window.dxpImsReady = new Event('dxpImsReady');
    window.dispatchEvent(new Event('dxpImsReady'));
  }, 500);
}

export function getMetadata(name) {
  return document.querySelector(`meta[name="${name}"]`);
}

function setApiParams(api, block) {
  const { el, collectionTag, ietf } = block;
  const complexQueryParams = getComplexQueryParams(el, collectionTag);
  if (complexQueryParams) api.searchParams.set('complexQuery', complexQueryParams);

  const [language, country] = ietf.split('-');
  if (language && country) {
    api.searchParams.set('language', language);
    api.searchParams.set('country', country);
  }

  return api.toString();
}

function getAuthoredList(col) {
  const authoredList = col.querySelectorAll('li');
  if (authoredList && authoredList.length) {
    return Array.from(authoredList).map((li) => li.textContent.trim()).join(',');
  }
  return col.textContent.trim();
}

export function getCaasUrl(block) {
  const isNonProd = !prodHosts.includes(window.location.host);
  const domain = `${isNonProd ? 'https://14257-chimera-stage.adobeioruntime.net/api/v1/web/chimera-0.0.1' : 'https://www.adobe.com/chimera-api'}`;
  let sources = 'da-dx-partners';
  let featuredQuery = '';
  Array.from(block.el.children).forEach((row) => {
    const cols = Array.from(row.children);
    const rowTitle = cols[0].textContent.trim().toLowerCase().replace(/ /g, '-');
    if (rowTitle === 'sources' && cols.length > 1) {
      sources = getAuthoredList(cols[1]);
    }
    if (isNonProd && rowTitle === 'featured-cards-stage' && cols.length > 1) {
      featuredQuery = `&featuredCards=${(getAuthoredList(cols[1]))}`;
    }
    if (!isNonProd && rowTitle === 'featured-cards' && cols.length > 1) {
      featuredQuery = `&featuredCards=${(getAuthoredList(cols[1]))}`;
    }
  });
  const api = new URL(`${domain}/collection?originSelection=${sources}${featuredQuery}&draft=false&flatFile=false&expanded=true`);
  return setApiParams(api, block);
}

export async function preloadResources(locales, miloLibs) {
  const locale = getLocale(locales);
  const cardBlocks = { 'dx-card-collection': '' };
  // since we are going to add search-full later
  // adding this code update now to prevent being forgotten since in search
  // block we are not aware of this logic
  const blockWithPlaceholders = ['search-full'];
  let isPreloadCalled = false;
  blockWithPlaceholders.forEach(async (item) => {
    const el = document.querySelector(`.${item}`);
    if (!el) return;
    if (!isPreloadCalled) {
      preloadPlaceholders(locale);
      isPreloadCalled = true;
    }
  });

  Object.entries(cardBlocks).forEach(async ([key]) => {
    const el = document.querySelector(`.${key}`);
    if (!el) return;

    preloadPlaceholders(locale);
    preloadLit(miloLibs);

    const block = {
      el,
      name: key,
      ietf: locale.ietf,
    };
    const caasUrl = getCaasUrl(block);
    preload(caasUrl);
    preload(getCaasTagsUrl());
  });
}

export function updateNavigation() {
  const gnavMeta = getMetadata('gnav-source');
  if (!gnavMeta) return;
  let { content } = gnavMeta;
  if (isDxpMember()) {
    content = getMetadataContent('gnav-loggedin-source') ?? '/eds/partners-shared/dx-loggedin-gnav';
  }
  gnavMeta.content = content;
}

export function updateFooter() {
  const footerMeta = getMetadata('footer-source');
  if (!footerMeta) return;
  let { content } = footerMeta;
  if (isDxpMember()) {
    content = getMetadataContent('footer-loggedin-source') ?? '/eds/partners-shared/dx-loggedin-footer';
  }
  footerMeta.content = content;
}

export async function setFeedback(getConfig) {
  const feedback = getMetadataContent('feedback');
  if (!feedback || feedback.toUpperCase() === 'FALSE' || feedback.toUpperCase() === 'NONE') return;
  const config = getConfig();

  const { prefix } = config.locale;
  const fragmentPath = `${prefix}/eds/partners-shared/fragments/feedback`;
  const url = new URL(fragmentPath, window.location.origin);

  try {
    const response = await fetch(`${url}.plain.html`);
    if (!response.ok) throw new Error(`Response was not ok ${response.statusText}`);

    const data = await response.text();
    const parser = new DOMParser();
    const page = parser.parseFromString(data, 'text/html');
    const main = document.querySelector('main');
    const block = page.querySelector('.feedback');
    const div = document.createElement('div');
    div.appendChild(block);
    if (main) main.appendChild(div);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error fetching plain html of feedback fragment:', error);
    // eslint-disable-next-line consistent-return
    return null;
  }
}
export async function invokeAfterImsIsReady(callback) {
  if (window.dxpImsReady) {
    await callback();
    return;
  }
  const handler = async () => {
    await callback();
    window.removeEventListener('dxpImsReady', handler);
  };
  window.addEventListener('dxpImsReady', handler);
}

export function loadPageToAnchor() {
  const urlHash = window.location.hash;

  if (urlHash) {
    const anchorElement = document.querySelector(urlHash);

    if (anchorElement) {
      window.scrollTo({ top: anchorElement.offsetTop, behavior: 'smooth' });
    }
  }
}

export function preventModalClose(_modal) {
  // prevent closing the modal by clicking outside
  const curtain = document.querySelector('.modal-curtain, .is-open');
  const blockClickOutside = (e) => {
    if (e.target === curtain) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  curtain.addEventListener('click', blockClickOutside, { capture: true });
}

export const previewHosts = ['partnerspreview.adobe.com', 'stage--da-dx-partners--adobecom.aem.live'];

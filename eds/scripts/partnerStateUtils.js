import { getRuntimeActionUrl } from '../blocks/utils/utils.js';
import {
  getCurrentProgramType,
  getPartnerCookieValue,
  invokeAfterImsIsReady,
} from './utils.js';
import { RT_DXP_STATE_MANAGEMENT_PATH } from '../blocks/utils/dxConstants.js';

function getErrorText(body) {
  const { error } = body || {};
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (typeof error.error === 'string') return error.error;
  if (typeof error.message === 'string') return error.message;
  return '';
}

function buildStateManagementBody(action, stateUpdates) {
  const body = {
    programType: getCurrentProgramType().toUpperCase(),
    action,
    email: getPartnerCookieValue('email'),
  };

  if (stateUpdates) {
    body.stateUpdates = stateUpdates;
  }

  return body;
}

async function callStateManagement(action, stateUpdates) {
  try {
    await new Promise((resolve, reject) => {
      invokeAfterImsIsReady(resolve).catch(reject);
    });
    //
    const imsToken = window.adobeIMS?.getAccessToken?.()?.token;
    if (!imsToken) throw new Error('Partner state update requires an IMS access token');

    const url = getRuntimeActionUrl(RT_DXP_STATE_MANAGEMENT_PATH);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: imsToken,
      },
      body: JSON.stringify(buildStateManagementBody(action, stateUpdates)),
    });

    const body = await response.json().catch(() => null);

    if (!response.ok) {
      // eslint-disable-next-line no-console
      console.error(`Partner state update failed, status: ${response.status}`);
      if (response.status === 400 || response.status === 409) {
        return { success: false, status: response.status, errorText: getErrorText(body) };
      }
      return { success: false, status: response.status, body };
    }

    return { success: true, status: response.status, body };
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Partner state update error', error);
    return { success: false, error };
  }
}

export function updateDxpState(action, stateUpdates) {
  return callStateManagement(action, stateUpdates);
}

export function refreshPartnerAccountState() {
  return callStateManagement('refreshPartnerAccountState');
}
export function refreshPartnerUserState() {
  return callStateManagement('refreshPartnerUserState');
}

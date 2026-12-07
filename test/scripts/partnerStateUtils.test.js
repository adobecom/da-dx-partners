import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setLibs } from '../../eds/scripts/utils.js';
import { updateDxpState, refreshPartnerAccountState, refreshPartnerUserState } from '../../eds/scripts/partnerStateUtils.js';

const { getConfig, setConfig, updateConfig } = await import(`${setLibs('/libs')}/utils/utils.js`);

describe('partnerStateUtils', () => {
  let originalConfig;
  let originalIms;
  let originalImsReady;

  beforeEach(() => {
    originalConfig = getConfig();
    originalIms = window.adobeIMS;
    originalImsReady = window.dxpImsReady;
    window.adobeIMS = { getAccessToken: sinon.stub().returns({ token: 'test-ims-token' }) };
    window.dxpImsReady = true;
    setConfig({ env: { name: 'stage' } });
  });

  afterEach(() => {
    sinon.restore();
    window.adobeIMS = originalIms;
    window.dxpImsReady = originalImsReady;
    updateConfig(originalConfig);
  });

  it('posts user state updates', async () => {
    const fetchStub = sinon.stub(window, 'fetch').resolves({ ok: true, status: 200, json: async () => ({ ok: true }) });
    document.cookie = 'partner_data={"DXP":{"email":"user@example.com"}}';
    window.history.replaceState({}, '', '/digitalexperience/');

    const result = await updateDxpState({ status: 'active' });

    expect(result.success).to.equal(true);
    expect(fetchStub.calledOnce).to.equal(true);
    expect(fetchStub.firstCall.args[0].origin).to.equal('https://partners.stage.adobe.com');
    expect(fetchStub.firstCall.args[1].method).to.equal('POST');
    expect(fetchStub.firstCall.args[1].headers.Authorization).to.equal('test-ims-token');
  });

  it('handles refresh requests without state updates', async () => {
    const fetchStub = sinon.stub(window, 'fetch').resolves({ ok: true, status: 200, json: async () => ({ refreshed: true }) });
    document.cookie = 'partner_data={"DXP":{"email":"user@example.com"}}';
    window.history.replaceState({}, '', '/digitalexperience/');

    const result = await refreshPartnerAccountState();

    expect(result.body).to.deep.equal({ refreshed: true });
    expect(fetchStub.firstCall.args[1].headers.Authorization).to.equal('test-ims-token');
  });

  it('refreshes partner user state through the same authorized request helper', async () => {
    const fetchStub = sinon.stub(window, 'fetch').resolves(new Response(JSON.stringify('User state refreshed'), { status: 200 }));

    const result = await refreshPartnerUserState();

    expect(result.success).to.be.true;
    expect(fetchStub.firstCall.args[1].headers.Authorization).to.equal('test-ims-token');
    expect(JSON.parse(fetchStub.firstCall.args[1].body).action).to.equal('refreshPartnerUserState');
  });

  it('accepts a JSON string response without expecting state in the body', async () => {
    const fetchStub = sinon.stub(window, 'fetch').resolves(new Response(JSON.stringify('Calendly booked'), { status: 200 }));

    const result = await updateDxpState('bookCalendly', { calendly: 'event-id' });

    expect(result).to.deep.equal({ success: true, status: 200, body: 'Calendly booked' });
    expect(fetchStub.calledOnce).to.equal(true);
    expect(JSON.parse(fetchStub.firstCall.args[1].body)).to.include({ action: 'bookCalendly' });
    expect(JSON.parse(fetchStub.firstCall.args[1].body).stateUpdates).to.deep.equal({ calendly: 'event-id' });
  });

  it('returns a rejected booking status and message without retrying', async () => {
    const fetchStub = sinon.stub(window, 'fetch').resolves(new Response(JSON.stringify({ error: 'Calendly already booked' }), { status: 400 }));
    sinon.stub(console, 'error');

    const result = await updateDxpState('bookCalendly', { calendly: 'event-id' });

    expect(result).to.deep.equal({ success: false, status: 400, errorText: 'Calendly already booked' });
    expect(fetchStub.calledOnce).to.equal(true);
  });

  [
    { action: 'cardCompleted', request: () => updateDxpState('cardCompleted', { cards: [7] }) },
    { action: 'cardUndo', request: () => updateDxpState('cardUndo', { cards: [7] }) },
    { action: 'bookCalendly', request: () => updateDxpState('bookCalendly', { calendly: 'event-id' }) },
    { action: 'refreshPartnerUserState', request: refreshPartnerUserState },
    { action: 'refreshPartnerAccountState', request: refreshPartnerAccountState },
    { action: 'customAction', request: () => updateDxpState('customAction') },
  ].forEach(({ action, request }) => {
    [
      { label: 'IMS is unavailable', ims: undefined },
      { label: 'IMS has no access token', ims: { getAccessToken: () => null } },
      { label: 'IMS has an empty token', ims: { getAccessToken: () => ({ token: '' }) } },
    ].forEach(({ label, ims }) => {
      it(`sends ${action} without Authorization when ${label}, without waiting for IMS readiness`, async () => {
        window.adobeIMS = ims;
        window.dxpImsReady = false;
        const fetchStub = sinon.stub(window, 'fetch')
          .resolves(new Response(JSON.stringify('State updated'), { status: 200 }));
        const errorLog = sinon.stub(console, 'error');

        const pending = request();

        expect(fetchStub.calledOnce).to.be.true;
        expect(fetchStub.firstCall.args[1].headers)
          .to.deep.equal({ 'Content-Type': 'application/json' });
        expect(JSON.parse(fetchStub.firstCall.args[1].body).action).to.equal(action);
        expect(fetchStub.firstCall.args[1].signal).to.be.instanceOf(AbortSignal);
        expect(await pending).to.deep.equal({ success: true, status: 200, body: 'State updated' });
        expect(errorLog.called).to.be.false;

        window.dxpImsReady = true;
        window.dispatchEvent(new Event('dxpImsReady'));
        expect(fetchStub.calledOnce).to.be.true;
      });
    });

    it(`sends ${action} with an available token even before IMS readiness`, async () => {
      window.dxpImsReady = false;
      const fetchStub = sinon.stub(window, 'fetch')
        .resolves(new Response(JSON.stringify('State updated'), { status: 200 }));

      const pending = request();

      expect(fetchStub.calledOnce).to.be.true;
      expect(fetchStub.firstCall.args[1].headers.Authorization).to.equal('test-ims-token');
      expect((await pending).success).to.be.true;
    });

    it(`times out ${action} after 10 seconds without retrying`, async () => {
      const clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      const errorLog = sinon.stub(console, 'error');
      const fetchStub = sinon.stub(window, 'fetch').callsFake((url, { signal }) => (
        new Promise((resolve, reject) => {
          signal.addEventListener('abort', () => {
            reject(new DOMException('Request aborted', 'AbortError'));
          }, { once: true });
        })
      ));
      let settled = false;
      const pending = request();
      pending.then(() => { settled = true; });

      await clock.tickAsync(9999);
      expect(settled).to.be.false;
      expect(fetchStub.firstCall.args[1].signal.aborted).to.be.false;
      await clock.tickAsync(1);
      const result = await pending;

      expect(result.success).to.be.false;
      expect(result.error.message).to.equal('Partner user state request timed out after 10 seconds');
      expect(fetchStub.firstCall.args[1].signal.aborted).to.be.true;
      expect(fetchStub.calledOnce).to.be.true;
      expect(errorLog.calledOnceWithExactly('Partner state update error', result.error)).to.be.true;
      expect(clock.countTimers()).to.equal(0);
    });
  });

  it('reports runtime authentication failures for requests sent without an IMS token', async () => {
    window.adobeIMS = undefined;
    const body = { error: 'Session unavailable' };
    const fetchStub = sinon.stub(window, 'fetch')
      .resolves(new Response(JSON.stringify(body), { status: 401 }));
    const errorLog = sinon.stub(console, 'error');

    const result = await updateDxpState('cardCompleted', { cards: [7] });

    expect(result).to.deep.equal({ success: false, status: 401, body });
    expect(fetchStub.calledOnce).to.be.true;
    expect(fetchStub.firstCall.args[1].headers).not.to.have.property('Authorization');
    expect(errorLog.calledOnceWithExactly('Partner state update failed, status: 401')).to.be.true;
  });

  it('times out stalled body reading even after successful response headers arrive', async () => {
    const clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    sinon.stub(console, 'error');
    const fetchStub = sinon.stub(window, 'fetch').callsFake(async (url, { signal }) => ({
      ok: true,
      status: 200,
      json: () => new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => {
          reject(new DOMException('Body reading aborted', 'AbortError'));
        }, { once: true });
      }),
    }));

    const pending = updateDxpState('cardCompleted', { cards: [7] });
    await clock.tickAsync(10000);
    const result = await pending;

    expect(result.success).to.be.false;
    expect(result.error.message).to.equal('Partner user state request timed out after 10 seconds');
    expect(fetchStub.calledOnce).to.be.true;
    expect(clock.countTimers()).to.equal(0);
  });

  it('clears the deadline when the user-state request succeeds', async () => {
    const clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const fetchStub = sinon.stub(window, 'fetch')
      .resolves(new Response(JSON.stringify('Card completed'), { status: 200 }));

    const result = await updateDxpState('cardCompleted', { cards: [7] });
    expect(result.success).to.be.true;
    expect(clock.countTimers()).to.equal(0);
    await clock.tickAsync(10000);
    expect(fetchStub.firstCall.args[1].signal.aborted).to.be.false;
  });

  it('clears the deadline when the server rejects the user-state request', async () => {
    const clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    sinon.stub(console, 'error');
    const fetchStub = sinon.stub(window, 'fetch')
      .resolves(new Response(JSON.stringify({ error: 'Rejected' }), { status: 400 }));

    const result = await updateDxpState('cardCompleted', { cards: [7] });
    expect(result).to.deep.equal({ success: false, status: 400, errorText: 'Rejected' });
    expect(clock.countTimers()).to.equal(0);
    await clock.tickAsync(10000);
    expect(fetchStub.firstCall.args[1].signal.aborted).to.be.false;
  });
});

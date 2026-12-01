import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setLibs } from '../../eds/scripts/utils.js';
import { updateDxpState, refreshPartnerAccountState } from '../../eds/scripts/partnerStateUtils.js';

const { getConfig, setConfig, updateConfig } = await import(`${setLibs('/libs')}/utils/utils.js`);

describe('partnerStateUtils', () => {
  let originalConfig;

  beforeEach(() => {
    originalConfig = getConfig();
    setConfig({ env: { name: 'stage' } });
  });

  afterEach(() => {
    sinon.restore();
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
  });

  it('handles refresh requests without state updates', async () => {
    sinon.stub(window, 'fetch').resolves({ ok: true, status: 200, json: async () => ({ refreshed: true }) });
    document.cookie = 'partner_data={"DXP":{"email":"user@example.com"}}';
    window.history.replaceState({}, '', '/digitalexperience/');

    const result = await refreshPartnerAccountState();

    expect(result.body).to.deep.equal({ refreshed: true });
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
});

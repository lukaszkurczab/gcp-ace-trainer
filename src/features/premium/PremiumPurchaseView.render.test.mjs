import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const require = createRequire(`${process.cwd()}/package.json`);
const React = require('react');
const ts = require('typescript');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const el = (name) => (props) => React.createElement(name, props, props.children);
const colors = new Proxy({}, { get: () => '#c' });
const zero = new Proxy({}, { get: () => 0 });
const empty = new Proxy({}, { get: () => ({}) });
const announced = [];
const native = { AccessibilityInfo: { announceForAccessibility: (text) => announced.push(text) }, ActivityIndicator: 'ActivityIndicator', Alert: {}, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) }, Linking: {}, Platform: { OS: 'ios' }, Pressable: 'Pressable', StyleSheet: { create: (v) => v }, Text: 'Text', View: 'View', useWindowDimensions: () => ({ fontScale: 1 }) };
const components = { Button: el('Button'), Icon: el('Icon'), InfoBlock: el('InfoBlock'), ListRow: el('ListRow'), Screen: el('Screen'), ScreenHeader: el('ScreenHeader'), SettingsGroup: el('SettingsGroup') };
const legalVariables = { premiumCheckoutEnabled: true, documentVersion: { en: 'v' }, terms: { premiumProductName: { en: 'Patternly Premium', pl: 'Patternly Premium' }, premiumServiceScope: { en: 'scope', pl: 'scope' }, merchantOfRecord: { en: 'seller', pl: 'seller' } } };
const code = ts.transpileModule(readFileSync('src/features/premium/PremiumPurchaseScreen.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const module = { exports: {} };
vm.runInNewContext(code, { module, exports: module.exports, performance: { now: () => 0 }, require: (name) => {
  if (name === 'react-native') return native;
  if (name === 'react-i18next') return { useTranslation: () => ({ t: (key) => key }) };
  if (name === '../../components') return components;
  if (name === '../../legal/legalVariables') return { legalVariables };
  if (name === '../../preferences') return { useAppPreferences: () => ({ locale: 'en' }), useThemedStyles: (factory) => factory(colors) };
  if (name === '../../theme') return { glassSurface: () => ({}), spacing: zero, typography: { body: { lineHeight: 22 } } };
  if (name === '../../constants/routes') return { ROUTES: { TERMS_OF_SERVICE: 'terms', PRIVACY_POLICY: 'privacy', ACCOUNT_ENTRY: 'account' } };
  if (name.startsWith('.') || name === 'expo-crypto') return {};
  return require(name);
} });
const { PremiumPurchaseView } = module.exports;

const base = { access: 'denied', blocked: false, storeActive: false, sources: [], reason: null, notice: null, receiptIssue: false };
const props = (over) => ({ navigation: { navigate() {}, goBack() {} }, accountKind: 'authenticated', hasCurrentLegalAcceptance: true, checkoutEnabled: true, loadState: { kind: 'ready', package: { product: { priceString: '49,99 zł' } } }, busy: null, purchaseState: base, managementFailure: null, instantStartAccepted: false, purchaseEnabled: false, serviceAvailable: true, storeActionsAvailable: true, onToggleConsent() {}, onAction() {}, onRefresh() {}, ...over });
async function view(over) {
  let tree;
  await act(async () => { tree = create(React.createElement(PremiumPurchaseView, props(over))); });
  const root = tree.root;
  const ids = root.findAll((n) => typeof n.type === 'string' && n.props.testID).map((n) => n.props.testID);
  const primary = root.findAllByType('Button').filter((b) => (b.props.variant ?? 'primary') === 'primary').map((b) => b.props.testID);
  const texts = root.findAllByType('Text').map((n) => [n.props.children].flat().join(''));
  return { ids, primary, texts, root, blocks: root.findAllByType('InfoBlock') };
}
const legalKeys = ['premiumRenewalSummary', 'premiumCancellationDetail'];

test('guest: one primary action (sign in), no notice, no store rows, links row', async () => {
  const v = await view({ accountKind: 'guest', loadState: { kind: 'unavailable' }, purchaseState: { ...base, blocked: true, notice: 'checking' }, serviceAvailable: false, storeActionsAvailable: false });
  assert.deepEqual(v.primary, ['premium-account-entry']);
  assert.equal(v.blocks.length, 0);
  for (const id of ['premium-purchase', 'premium-restore', 'premium-manage']) assert.ok(!v.ids.includes(id), id);
  for (const id of ['premium-terms', 'premium-privacy', 'premium-subscription-terms']) assert.ok(v.ids.includes(id), id);
  assert.ok(!v.ids.includes('premium-details'), 'terms are folded when nothing can be bought');
  await act(async () => { v.root.findByProps({ testID: 'premium-subscription-terms' }).props.onPress(); });
  const open = v.root.findAllByType('Text').map((n) => [n.props.children].flat().join(''));
  for (const key of [...legalKeys, 'premiumAgeRequirement']) assert.ok(open.includes(key), key);
  assert.ok(!open.includes('premiumSeller'), 'seller details need an account');
});

test('account without Premium: purchase is the only primary action, with price, consent, restore and links', async () => {
  const v = await view({});
  assert.deepEqual(v.primary, ['premium-purchase']);
  assert.ok(v.ids.includes('premium-storefront-price'));
  assert.equal(v.root.findByProps({ testID: 'premium-purchase' }).props.children, 'premiumPurchaseFor');
  for (const id of ['premium-instant-start-checkbox', 'premium-restore', 'premium-terms', 'premium-privacy', 'premium-renewal-terms']) assert.ok(v.ids.includes(id), id);
  assert.ok(!v.ids.includes('premium-details'), 'the other terms stay folded');
  assert.ok(!v.ids.includes('premium-manage'));
  assert.ok(!v.ids.includes('premium-refresh'));
  for (const key of ['premiumRenewalSummary', 'premiumInstantStartConsent']) assert.ok(v.texts.includes(key), key);
  assert.ok(!v.texts.includes('premiumCancellationDetail'), 'cancellation is one tap away, in the folded terms');
  assert.equal(v.texts.filter((x) => x === 'premiumTitle').length, 0);
  await act(async () => { v.root.findByProps({ testID: 'premium-subscription-terms' }).props.onPress(); });
  const open = v.root.findAllByType('Text').map((n) => [n.props.children].flat().join(''));
  for (const key of [...legalKeys, 'premiumAgeRequirement', 'premiumSeller', 'premiumWithdrawalDetail']) assert.equal(open.filter((x) => x === key).length, 1, `${key} once`);
});

test('purchases unavailable: one status message, no purchase button, restore and manage rows remain', async () => {
  const v = await view({ loadState: { kind: 'unavailable' }, purchaseState: { ...base, blocked: true, notice: 'checking' } });
  assert.deepEqual(v.primary, []);
  assert.equal(v.blocks.length, 1);
  assert.equal(v.blocks[0].props.testID, 'premium-unavailable');
  assert.equal(v.blocks[0].props.tone, undefined);
  assert.ok(!v.ids.includes('premium-purchase'));
  assert.ok(!v.ids.includes('premium-instant-start-checkbox'));
  for (const id of ['premium-restore', 'premium-manage', 'premium-terms', 'premium-privacy']) assert.ok(v.ids.includes(id), id);
});

test('Terms required: one warning with one action to the Terms instead of the purchase', async () => {
  const opened = [];
  const v = await view({ hasCurrentLegalAcceptance: false, purchaseEnabled: false, navigation: { navigate: (route) => opened.push(route), goBack() {} } });
  assert.deepEqual(v.primary, ['premium-terms-required-open']);
  assert.deepEqual(v.blocks.map((b) => b.props.testID), ['premium-terms-required']);
  assert.ok(!v.ids.includes('premium-instant-start-checkbox'));
  v.root.findByProps({ testID: 'premium-terms-required-open' }).props.onPress();
  assert.deepEqual(opened, ['terms']);
});

test('purchases unavailable and Terms not accepted: only the unavailable message', async () => {
  const v = await view({ hasCurrentLegalAcceptance: false, loadState: { kind: 'unavailable' }, purchaseState: { ...base, blocked: true, notice: 'checking' } });
  assert.deepEqual(v.blocks.map((b) => b.props.testID), ['premium-unavailable']);
  assert.ok(!v.ids.includes('premium-details'));
});

test('Premium active: confirmed notice, manage is the primary action, refresh and restore are secondary rows', async () => {
  const v = await view({ purchaseState: { ...base, access: 'verified', storeActive: true, sources: [{ store: 'APP_STORE' }] }, loadState: { kind: 'unavailable' } });
  assert.deepEqual(v.primary, ['premium-manage']);
  assert.ok(v.ids.includes('premium-active'));
  assert.equal(v.blocks.length, 1);
  assert.equal(v.blocks[0].props.tone, 'success');
  for (const id of ['premium-refresh', 'premium-restore', 'premium-terms', 'premium-privacy']) assert.ok(v.ids.includes(id), id);
  assert.ok(!v.ids.includes('premium-purchase'));
  assert.equal(v.ids.filter((id) => id === 'premium-manage').length, 1);
});

test('the benefit behind the tapped mode leads the list', async () => {
  const labels = (v) => v.root.findByProps({ testID: 'premium-benefits' }).findAllByType('Text').map((n) => n.props.children);
  const requested = (v) => v.root.findAllByType('Text').filter((n) => n.props.testID === 'premium-requested-feature').map((n) => n.props.children);
  const plain = await view({});
  assert.deepEqual(labels(plain), ['premiumBenefitTopics', 'premiumBenefitExams', 'premiumBenefitInterviews']);
  assert.deepEqual(requested(plain), []);
  for (const [feature, first, count] of [['Certification Exam Simulation', 'premiumBenefitExams', 3], ['Interview Simulation', 'premiumBenefitInterviews', 3], ['Design Interview Simulation', 'premiumBenefitInterviews', 3], ['Approach Challenge', 'Approach Challenge', 4]]) {
    const v = await view({ feature });
    assert.equal(labels(v)[0], first); assert.equal(labels(v).length, count); assert.deepEqual(requested(v), [first]);
  }
});

test('buying without consent never purchases: it marks the consent and announces it', async () => {
  const actions = [];
  const onAction = (action) => actions.push(action);
  const v = await view({ onAction });
  assert.ok(!v.ids.includes('premium-consent-hint'), 'no hint before the tap');
  assert.equal(v.root.findByProps({ testID: 'premium-purchase' }).props.disabled, false);
  announced.length = 0;
  await act(async () => { v.root.findByProps({ testID: 'premium-purchase' }).props.onPress(); });
  assert.deepEqual(actions, []);
  assert.deepEqual(announced, ['premiumConsentHint']);
  assert.ok(v.root.findByProps({ testID: 'premium-consent-hint' }));
  const accepted = await view({ onAction, instantStartAccepted: true, purchaseEnabled: true });
  await act(async () => { accepted.root.findByProps({ testID: 'premium-purchase' }).props.onPress(); });
  assert.deepEqual(actions, ['purchase']);
  assert.equal((await view({ instantStartAccepted: true, purchaseEnabled: false })).root.findByProps({ testID: 'premium-purchase' }).props.disabled, true);
  assert.match(readFileSync('src/features/premium/PremiumPurchaseScreen.tsx', 'utf8'), /action === "purchase" && \(!purchaseEnabled/u, 'the screen keeps its own guard');
});

test('a failed offer load can be retried, an unavailable offer cannot', async () => {
  let retries = 0;
  const failed = await view({ loadState: { kind: 'failure' }, onRetryOffer: () => { retries += 1; } });
  await act(async () => { failed.root.findByProps({ testID: 'premium-retry-offer' }).props.onPress(); });
  assert.equal(retries, 1);
  assert.deepEqual(failed.primary, ['premium-retry-offer']);
  assert.ok(!(await view({ loadState: { kind: 'unavailable' } })).ids.includes('premium-retry-offer'));
});

test('layout keys exist in all locales and the removed label is gone', () => {
  for (const locale of ['en', 'pl', 'de', 'fr', 'es', 'it', 'et']) {
    const settings = JSON.parse(readFileSync(`src/locales/${locale}/settings.json`, 'utf8'));
    for (const key of ['premiumSubscriptionTerms', 'premiumAgeRequirement', 'premiumHeadline', 'premiumBenefitTopics', 'premiumBenefitExams', 'premiumBenefitInterviews', 'premiumConsentHint']) assert.ok(settings[key], `${locale}:${key}`);
    for (const key of ['premiumHeadline', 'premiumBenefitTopics', 'premiumBenefitExams', 'premiumBenefitInterviews']) assert.ok(settings[key].split(' ').length <= (key === 'premiumHeadline' ? 6 : 3), `${locale}:${key} stays short`);
    const common = JSON.parse(readFileSync(`src/locales/${locale}/common.json`, 'utf8'));
    for (const feature of ['Approach Challenge', 'Certification Exam Simulation', 'Design Interview Simulation', 'Interview Simulation', 'Try again']) assert.ok(common[feature], `${locale}:${feature}`);
    assert.equal('premiumCancellation' in settings, false, locale);
    assert.doesNotMatch(settings.premiumBenefitTopics, /node|węzł|Knoten|nœud|nodo|sõlm/iu, locale);
  }
});

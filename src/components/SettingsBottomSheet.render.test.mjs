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

// Minimal host doubles: Animated values record their last value; PanResponder hands back its config so
// the test can drive drag callbacks directly; Alert records its buttons.
const alerts = [];
let reduceMotionEnabled = false;
let keyboardVisible = false;
let keyboardDismissals = 0;
class AnimatedValue { constructor(value) { this.value = value; } setValue(value) { this.value = value; } }
const animation = (value, config) => ({ start: done => { value.setValue(config.toValue); done?.(); } });
const native = {
  AccessibilityInfo: { addEventListener: () => ({ remove: () => {} }), isReduceMotionEnabled: () => Promise.resolve(reduceMotionEnabled) },
  Alert: { alert: (title, message, buttons) => { alerts.push({ buttons, message, title }); } },
  Animated: { spring: animation, timing: animation, Value: AnimatedValue, View: 'AnimatedView' },
  Keyboard: { dismiss: () => { keyboardDismissals += 1; keyboardVisible = false; }, isVisible: () => keyboardVisible },
  KeyboardAvoidingView: 'KeyboardAvoidingView', Modal: 'Modal', Pressable: 'Pressable', ScrollView: 'ScrollView', Text: 'Text', View: 'View',
  PanResponder: { create: config => ({ panHandlers: { panConfig: config } }) },
  Platform: { OS: 'ios' }, StyleSheet: { create: value => value, absoluteFill: {}, hairlineWidth: 1 },
};
const code = ts.transpileModule(readFileSync('src/components/SettingsBottomSheet.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const module = { exports: {} };
vm.runInNewContext(code, { module, exports: module.exports, require: name => {
  if (name === 'react-native') return native;
  if (name === 'react-i18next') return { useTranslation: () => ({ t: key => key }) };
  if (name === 'react-native-safe-area-context') return { useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
  if (name.includes('preferences')) return { useThemedStyles: () => ({}) };
  if (name === './Button') return { Button: props => React.createElement('Button', props, props.children) };
  if (name.endsWith('/theme')) return { radius: {}, spacing: { lg: 24 }, typography: {} };
  return require(name);
} });
const { SettingsBottomSheet, shouldDismissSheetDrag, shouldStartSheetDrag } = module.exports;

async function render(props) {
  let tree;
  await act(async () => {
    tree = create(React.createElement(SettingsBottomSheet, { closeLabel: 'Close', title: 'Data details', visible: true, ...props }, React.createElement('Body')));
  });
  return tree;
}

const texts = node => node.findAllByType('Text').map(text => text.props.children);
const sheetOf = tree => tree.root.findByProps({ accessibilityViewIsModal: true });
const dragRegionOf = tree => tree.root.findByProps({ testID: 'settings-bottom-sheet-drag-region' });
function layout(tree, height) { sheetOf(tree).props.onLayout({ nativeEvent: { layout: { height } } }); }
function drag(tree, dy, vy = 0) {
  const config = dragRegionOf(tree).props.panConfig;
  assert.equal(config.onStartShouldSetPanResponder(), true, 'touches starting on the region are claimed (iOS delivers no move offer otherwise)');
  assert.equal(config.onMoveShouldSetPanResponder({}, { dx: 0, dy }), dy > 6);
  config.onPanResponderMove({}, { dx: 0, dy });
  config.onPanResponderRelease({}, { dx: 0, dy, vy });
}
const translateYOf = tree => sheetOf(tree).props.style[1].transform[0].translateY;

test('the sheet has no visible close button; backdrop, Android back and VoiceOver escape all dismiss it', async () => {
  let closed = 0;
  const tree = await render({ onClose: () => { closed += 1; } });
  try {
    assert.equal(tree.root.findAll(node => node.props.testID === 'settings-bottom-sheet-close').length, 0);
    assert.ok(!texts(tree.root).includes('Close'), 'the close label is not rendered as visible text');
    const backdrop = tree.root.findByProps({ testID: 'settings-bottom-sheet-backdrop' });
    assert.equal(backdrop.props.accessibilityLabel, 'Close');
    assert.equal(backdrop.props.accessibilityRole, 'button');
    backdrop.props.onPress();
    tree.root.findByType('Modal').props.onRequestClose();
    sheetOf(tree).props.onAccessibilityEscape();
    assert.equal(closed, 3);
  } finally {
    await act(async () => { tree.unmount(); });
  }
});

test('grabber and title stay in one fixed drag region outside the scrolling content, which does not bounce', async () => {
  const tree = await render({ onClose: () => {} });
  try {
    const sheet = sheetOf(tree);
    const region = dragRegionOf(tree);
    const scroll = tree.root.findByType('ScrollView');
    assert.equal(sheet.children[0], region, 'the drag region is the first direct child of the sheet');
    assert.equal(sheet.children[1], scroll, 'only the content below the region scrolls');
    assert.ok(region.props.panConfig, 'the drag responder is attached to the grabber and title region');
    assert.equal(scroll.props.panConfig, undefined, 'scrolling content never carries the dismiss gesture');
    assert.deepEqual(texts(region), ['Data details']);
    assert.equal(region.findByType('Text').props.accessibilityRole, 'header');
    assert.deepEqual(texts(scroll), []);
    assert.equal(scroll.findAllByType('Body').length, 1);
    assert.equal(scroll.props.alwaysBounceVertical, false);
  } finally {
    await act(async () => { tree.unmount(); });
  }
});

test('intro is optional and, when given, scrolls with the content', async () => {
  const tree = await render({ intro: 'Deadline: 1/2/2027', onClose: () => {} });
  try {
    assert.deepEqual(texts(tree.root.findByType('ScrollView')), ['Deadline: 1/2/2027']);
  } finally {
    await act(async () => { tree.unmount(); });
  }
});

test('drag thresholds: a quarter of the sheet height or a fast downward flick dismisses; upward or sideways never does', () => {
  assert.equal(shouldDismissSheetDrag(101, 0, 400), true);
  assert.equal(shouldDismissSheetDrag(99, 0, 400), false);
  assert.equal(shouldDismissSheetDrag(20, 1.2, 400), true);
  assert.equal(shouldDismissSheetDrag(-50, 2, 400), false);
  assert.equal(shouldStartSheetDrag(0, 10), true);
  assert.equal(shouldStartSheetDrag(30, 10), false, 'horizontal moves stay with the content');
  assert.equal(shouldStartSheetDrag(0, -10), false);
});

test('dragging the region past the threshold closes the sheet; a short drag springs back', async () => {
  let closed = 0;
  const tree = await render({ onClose: () => { closed += 1; } });
  try {
    layout(tree, 400);
    drag(tree, 60);
    assert.equal(closed, 0);
    assert.equal(translateYOf(tree).value, 0, 'a short drag returns to rest');
    drag(tree, 160);
    assert.equal(closed, 1);
    assert.equal(translateYOf(tree).value, 400, 'a dismissing drag animates the sheet out');
  } finally {
    await act(async () => { tree.unmount(); });
  }
});

test('a dismiss guard with unsaved changes asks inside the sheet before backdrop, back, escape or drag drop the draft', async () => {
  let closed = 0;
  let discarded = 0;
  alerts.length = 0;
  const tree = await render({ dismissGuard: { hasUnsavedChanges: true, onDiscard: () => { discarded += 1; } }, onClose: () => { closed += 1; } });
  const confirmOf = () => tree.root.findAll(node => node.props.testID === 'settings-bottom-sheet-discard');
  try {
    layout(tree, 400);
    for (const dismiss of [
      () => tree.root.findByProps({ testID: 'settings-bottom-sheet-backdrop' }).props.onPress(),
      () => tree.root.findByType('Modal').props.onRequestClose(),
      () => sheetOf(tree).props.onAccessibilityEscape(),
      () => drag(tree, 200),
    ]) {
      await act(async () => { dismiss(); });
      assert.equal(confirmOf().length, 1, 'the sheet itself asks');
      assert.ok(texts(tree.root).includes('Discard changes?'), 'the title becomes the question');
      assert.ok(texts(tree.root).includes('What you entered in this form will be lost.'));
      await act(async () => { tree.root.findByProps({ testID: 'settings-bottom-sheet-keep-editing' }).props.onPress(); });
      assert.equal(confirmOf().length, 0, 'Keep editing returns to the form');
    }
    assert.equal(closed, 0, 'nothing closes silently');
    assert.equal(alerts.length, 0, 'no native alert and no second modal');
    assert.equal(translateYOf(tree).value, 0, 'the dragged sheet returns while the user decides');
    assert.ok(tree.root.findAllByType('Body').length === 1, 'the form stays mounted while the user decides');
    await act(async () => { tree.root.findByProps({ testID: 'settings-bottom-sheet-backdrop' }).props.onPress(); });
    const discard = tree.root.findByProps({ testID: 'settings-bottom-sheet-discard-confirm' });
    assert.equal(discard.props.variant, 'secondary', 'Discard is not the main action');
    assert.match(readFileSync('src/components/SettingsBottomSheet.tsx', 'utf8'), /labelStyle=\{styles\.dangerLabel\}[^\n]*settings-bottom-sheet-discard-confirm/, 'Discard has the danger label colour');
    await act(async () => { discard.props.onPress(); });
    assert.equal(discarded, 1);
    assert.equal(closed, 1);
  } finally {
    await act(async () => { tree.unmount(); });
  }
});

// Portion F (11.12): with the keyboard up the first tap on the backdrop asks at once (no tap that only hides the keyboard).
test('with the keyboard up, the first backdrop tap asks "Discard changes?" and hides the keyboard', async () => {
  let closed = 0;
  keyboardVisible = true;
  keyboardDismissals = 0;
  const tree = await render({ dismissGuard: { hasUnsavedChanges: true, onDiscard: () => {} }, onClose: () => { closed += 1; } });
  try {
    const backdrop = tree.root.findByProps({ testID: 'settings-bottom-sheet-backdrop' });
    await act(async () => {
      backdrop.props.onTouchStart({ nativeEvent: { pageX: 100, pageY: 100 } });
      backdrop.props.onTouchEnd({ nativeEvent: { pageX: 102, pageY: 101 } });
      // The press that may follow the same tap does not toggle the question back.
      backdrop.props.onPress();
    });
    assert.ok(texts(tree.root).includes('Discard changes?'));
    assert.equal(keyboardDismissals, 1);
    assert.equal(closed, 0);
    // A drag that starts on the backdrop is not a tap.
    await act(async () => { tree.root.findByProps({ testID: 'settings-bottom-sheet-keep-editing' }).props.onPress(); });
    keyboardVisible = true;
    await act(async () => {
      backdrop.props.onTouchStart({ nativeEvent: { pageX: 100, pageY: 100 } });
      backdrop.props.onTouchEnd({ nativeEvent: { pageX: 100, pageY: 180 } });
    });
    assert.ok(!texts(tree.root).includes('Discard changes?'));
  } finally {
    keyboardVisible = false;
    await act(async () => { tree.unmount(); });
  }
});

test('a dismiss guard without changes lets the sheet close directly', async () => {
  let closed = 0;
  alerts.length = 0;
  const tree = await render({ dismissGuard: { hasUnsavedChanges: false, onDiscard: () => assert.fail('nothing to discard') }, onClose: () => { closed += 1; } });
  try {
    tree.root.findByProps({ testID: 'settings-bottom-sheet-backdrop' }).props.onPress();
    assert.equal(closed, 1);
    assert.equal(alerts.length, 0);
  } finally {
    await act(async () => { tree.unmount(); });
  }
});

test('Reduce Motion: the sheet fades and a released drag snaps without spring or slide', async () => {
  reduceMotionEnabled = true;
  let closed = 0;
  const tree = await render({ onClose: () => { closed += 1; } });
  try {
    await act(async () => { await Promise.resolve(); });
    assert.equal(tree.root.findByType('Modal').props.animationType, 'fade');
    layout(tree, 400);
    drag(tree, 60);
    assert.equal(translateYOf(tree).value, 0);
    drag(tree, 160);
    assert.equal(closed, 1);
  } finally {
    reduceMotionEnabled = false;
    await act(async () => { tree.unmount(); });
  }
});

test('request forms guard typed text; every guard text exists in all 7 locales', () => {
  const privacy = readFileSync('src/features/home/PrivacyRequestsScreen.tsx', 'utf8');
  const legal = readFileSync('src/features/home/LegalRequestsScreen.tsx', 'utf8');
  assert.match(privacy, /dismissGuard=\{\{ hasUnsavedChanges: narrative\.trim\(\)\.length > 0, onDiscard: \(\) => setNarrative\(""\) \}\}/);
  assert.match(legal, /dismissGuard=\{\{ hasUnsavedChanges: \[narrative, email, transactionId\]\.some\(\(value\) => value\.trim\(\)\.length > 0\), onDiscard: discardDraft \}\}/);
  for (const locale of ['en', 'pl', 'de', 'fr', 'es', 'it', 'et']) {
    const common = JSON.parse(readFileSync(`src/locales/${locale}/common.json`, 'utf8'));
    for (const key of ['Discard changes?', 'Discard', 'Keep editing', 'What you entered in this form will be lost.']) {
      assert.ok(common[key]?.trim(), `${locale} ${key}`);
      if (locale !== 'en') assert.notEqual(common[key], key, `${locale} ${key} is translated`);
    }
  }
});

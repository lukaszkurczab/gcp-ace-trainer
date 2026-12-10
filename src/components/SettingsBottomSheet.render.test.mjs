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

const native = {
  KeyboardAvoidingView: 'KeyboardAvoidingView', Modal: 'Modal', Pressable: 'Pressable', ScrollView: 'ScrollView', Text: 'Text', View: 'View',
  Platform: { OS: 'ios' }, StyleSheet: { create: value => value, absoluteFill: {}, hairlineWidth: 1 },
};
const code = ts.transpileModule(readFileSync('src/components/SettingsBottomSheet.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const module = { exports: {} };
vm.runInNewContext(code, { module, exports: module.exports, require: name => {
  if (name === 'react-native') return native;
  if (name === 'react-native-safe-area-context') return { useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
  if (name.includes('preferences')) return { useThemedStyles: () => ({}) };
  if (name.endsWith('/theme')) return { radius: {}, spacing: { lg: 24 }, typography: {} };
  return require(name);
} });
const { SettingsBottomSheet } = module.exports;

async function render(props) {
  let tree;
  await act(async () => {
    tree = create(React.createElement(SettingsBottomSheet, { closeLabel: 'Close', title: 'Data details', visible: true, ...props }, React.createElement('Body')));
  });
  return tree;
}

const texts = node => node.findAllByType('Text').map(text => text.props.children);

test('the sheet has no visible close button; backdrop, Android back and VoiceOver escape all dismiss it', async () => {
  let closed = 0;
  const tree = await render({ onClose: () => { closed += 1; } });
  try {
    assert.equal(tree.root.findAll(node => node.props.testID === 'settings-bottom-sheet-close').length, 0);
    assert.ok(!texts(tree.root).includes('Close'), 'the close label is not rendered as visible text');
    const backdrop = tree.root.findByProps({ testID: 'settings-bottom-sheet-backdrop' });
    assert.equal(backdrop.props.accessibilityLabel, 'Close');
    assert.equal(backdrop.props.accessibilityRole, 'button');
    const sheet = tree.root.findByProps({ accessibilityViewIsModal: true });
    backdrop.props.onPress();
    tree.root.findByType('Modal').props.onRequestClose();
    sheet.props.onAccessibilityEscape();
    assert.equal(closed, 3);
  } finally {
    await act(async () => { tree.unmount(); });
  }
});

test('grabber and title stay in one fixed region outside the scrolling content, which does not bounce', async () => {
  const tree = await render({ onClose: () => {} });
  try {
    const sheet = tree.root.findByProps({ accessibilityViewIsModal: true });
    const region = tree.root.findByProps({ testID: 'settings-bottom-sheet-drag-region' });
    const scroll = tree.root.findByType('ScrollView');
    const sheetChildren = sheet.children;
    assert.equal(sheetChildren[0], region, 'the drag region is the first direct child of the sheet');
    assert.equal(sheetChildren[1], scroll, 'only the content below the region scrolls');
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

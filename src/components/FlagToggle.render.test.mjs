import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const require = createRequire(`${process.cwd()}/package.json`);
const React = require('react');
const ts = require('typescript');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const colors = { primary: '#primary', textSecondary: '#secondary', textMuted: '#muted' };
const native = { Pressable: 'Pressable', StyleSheet: { create: value => value } };
const code = ts.transpileModule(readFileSync('src/components/FlagToggle.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const module = { exports: {} };
vm.runInNewContext(code, { module, exports: module.exports, require: name => {
  if (name === 'react-native') return native;
  if (name === 'react-i18next') return { useTranslation: () => ({ t: key => key }) };
  if (name.includes('preferences')) return { useAppPreferences: () => ({ colors }), useThemedStyles: factory => factory(colors) };
  if (name === './Icon') return { Icon: props => React.createElement('Icon', props) };
  if (name.endsWith('/theme')) return {};
  return require(name);
} });
const { FlagToggle, FLAG_TOGGLE_BOX_SIZE, FLAG_TOGGLE_MIN_TOUCH_TARGET } = module.exports;

async function render(props) {
  let tree;
  await act(async () => { tree = create(React.createElement(FlagToggle, { onPress: () => {}, testID: 'flag', ...props })); });
  const button = tree.root.findByType('Pressable');
  return { button, icon: tree.root.findByType('Icon') };
}

test('off: outlined neutral flag, label "Flag question", not selected', async () => {
  const { button, icon } = await render({ flagged: false });
  assert.equal(button.props.accessibilityLabel, 'Flag question');
  assert.equal(button.props.accessibilityRole, 'button');
  assert.deepEqual(JSON.parse(JSON.stringify(button.props.accessibilityState)), { selected: false, disabled: false });
  assert.equal(icon.props.name, 'flag');
  assert.equal(icon.props.color, '#secondary');
});

test('on: filled flag in the primary colour, label "Remove flag", selected', async () => {
  const { button, icon } = await render({ flagged: true });
  assert.equal(button.props.accessibilityLabel, 'Remove flag');
  assert.deepEqual(JSON.parse(JSON.stringify(button.props.accessibilityState)), { selected: true, disabled: false });
  assert.equal(icon.props.name, 'flag-filled');
  assert.equal(icon.props.color, '#primary');
});

test('touch area reaches 44 pt through hitSlop and press calls back; disabled mutes and blocks', async () => {
  let presses = 0;
  const { button } = await render({ flagged: false, onPress: () => { presses += 1; } });
  assert.equal(FLAG_TOGGLE_BOX_SIZE + 2 * button.props.hitSlop, FLAG_TOGGLE_MIN_TOUCH_TARGET);
  button.props.onPress();
  assert.equal(presses, 1);
  const disabled = await render({ disabled: true, flagged: true });
  assert.equal(disabled.button.props.disabled, true);
  assert.equal(disabled.icon.props.color, '#muted');
});

test('architecture: both the exam and Coding Mock use the shared FlagToggle, no local flag buttons remain', () => {
  const exam = readFileSync('src/features/exam/ExamScreen.tsx', 'utf8');
  const simulation = readFileSync('src/features/simulation/SimulationSessionSurface.tsx', 'utf8');
  for (const source of [exam, simulation]) {
    assert.match(source, /<FlagToggle /);
    assert.doesNotMatch(source, /name="flag"|leadingIcon="flag"/);
  }
  assert.doesNotMatch(simulation, /"Flag question for review"|"Remove flag from question"/);
  // The shared component is the only place that decides the flag label.
  const offenders = [];
  const walk = dir => { for (const entry of readdirSync(dir)) { const path = `${dir}/${entry}`; if (statSync(path).isDirectory()) walk(path); else if (/\.tsx$/.test(path) && path !== 'src/components/FlagToggle.tsx' && /"Flag question"/.test(readFileSync(path, 'utf8'))) offenders.push(path); } };
  walk('src');
  assert.deepEqual(offenders, []);
});

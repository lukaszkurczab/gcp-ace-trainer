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

const colors = { primary: '#primary', onPrimary: '#onPrimary', surface: '#surface', border: '#border', danger: '#danger', textSecondary: '#secondary' };
const native = { Pressable: 'Pressable', Text: 'Text', View: 'View', StyleSheet: { create: value => value } };
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const code = ts.transpileModule(readFileSync('src/features/home/WeekdayPicker.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const module = { exports: {} };
vm.runInNewContext(code, { module, exports: module.exports, Object, require: name => {
  if (name === 'react-native') return native;
  if (name === 'react-i18next') return { useTranslation: () => ({ t: key => `t:${key}` }) };
  if (name.endsWith('/domain')) return { GOAL_DAY_IDS: DAYS };
  if (name.endsWith('/preferences')) return { useThemedStyles: factory => factory(colors) };
  if (name.endsWith('/theme')) return { radius: { md: 10, pill: 999 }, spacing: { xxs: 2, xs: 4, sm: 8 }, typography: { small: { fontSize: 13 } } };
  return require(name);
} });
const { WeekdayChips, WeekdayPicker, WEEKDAY_LABEL_KEYS, WEEKDAY_SHORT_LABEL_KEYS } = module.exports;

async function render(props) {
  let tree;
  await act(async () => { tree = create(React.createElement(WeekdayPicker, { onToggleDay: () => {}, selectedDays: [], ...props })); });
  return tree.root.findAllByType('Pressable');
}

function styleOf(chip, pressed = false) {
  return chip.props.style({ pressed }).filter(Boolean);
}

test('renders seven chips Mon…Sun with short labels and full-name accessibility labels', async () => {
  const chips = await render({ selectedDays: ['sat', 'mon'] });
  assert.equal(chips.length, 7);
  assert.deepEqual(chips.map((chip) => chip.props.accessibilityLabel), DAYS.map((day) => `t:${WEEKDAY_LABEL_KEYS[day]}`));
  assert.deepEqual(chips.map((chip) => chip.findByType('Text').props.children), DAYS.map((day) => `t:${WEEKDAY_SHORT_LABEL_KEYS[day]}`));
  assert.deepEqual(chips.map((chip) => chip.props.accessibilityRole), Array(7).fill('button'));
});

test('selected days use primary with onPrimary text (D10); others stay neutral', async () => {
  const chips = await render({ selectedDays: ['wed'] });
  const wed = chips[2];
  const thu = chips[3];
  assert.equal(wed.props.accessibilityState.selected, true);
  assert.equal(thu.props.accessibilityState.selected, false);
  assert.ok(styleOf(wed).some((style) => style.backgroundColor === '#primary' && style.borderColor === '#primary'));
  assert.ok(wed.findByType('Text').props.style.some((style) => style && style.color === '#onPrimary'));
  assert.ok(styleOf(thu).some((style) => style.backgroundColor === '#surface' && style.borderColor === '#border'));
});

test('invalid marks only unselected chips with the danger border', async () => {
  const chips = await render({ selectedDays: ['mon'], invalid: true });
  assert.ok(styleOf(chips[0]).some((style) => style.borderColor === '#primary'));
  assert.ok(styleOf(chips[1]).some((style) => style.borderColor === '#danger'));
});

test('pressing a chip reports its day id and testIDs come from the caller', async () => {
  const pressed = [];
  const chips = await render({ onToggleDay: (day) => pressed.push(day), testIDForDay: (day) => `day-${day}` });
  assert.deepEqual(chips.map((chip) => chip.props.testID), DAYS.map((day) => `day-${day}`));
  await act(async () => { chips[4].props.onPress(); chips[6].props.onPress(); });
  assert.deepEqual(pressed, ['fri', 'sun']);
});

test('disabled chips are not pressable and say so', async () => {
  const chips = await render({ disabled: true });
  assert.ok(chips.every((chip) => chip.props.disabled === true && chip.props.accessibilityState.disabled === true));
});

test('the grid wraps 4+3 with 44 pt minimum targets', () => {
  const source = readFileSync('src/features/home/WeekdayPicker.tsx', 'utf8');
  assert.match(source, /grid: \{[^}]*flexDirection: "row"[^}]*flexWrap: "wrap"/);
  assert.match(source, /day: \{[^}]*flexBasis: "20%"[^}]*flexGrow: 1[^}]*minHeight: 44[^}]*minWidth: 44/);
});

test('goal form and schedule editor share the one picker', () => {
  const goal = readFileSync('src/features/home/GoalCadenceScreen.tsx', 'utf8');
  const editor = readFileSync('src/features/home/LearningPlanEditorScreen.tsx', 'utf8');
  assert.match(goal, /<WeekdayPicker [^>]*testIDForDay=\{runtimeSelectors\.goal\.day\}/);
  assert.match(editor, /<WeekdayPicker [^>]*testIDForDay=\{runtimeSelectors\.learningPlan\.editorDay\}/);
  assert.doesNotMatch(goal + editor, /GOAL_DAY_IDS\.map|DAYS\.map/, 'no screen renders its own day chips');
});

test('read-only WeekdayChips show the picker short labels and announce the full names once', async () => {
  let tree;
  await act(async () => { tree = create(React.createElement(WeekdayChips, { days: ['mon', 'thu'], testID: 'days' })); });
  const root = tree.root.findAll((node) => node.type === 'View' && node.props.testID === 'days')[0];
  assert.equal(root.props.accessible, true);
  assert.equal(root.props.accessibilityLabel, `t:${WEEKDAY_LABEL_KEYS.mon}, t:${WEEKDAY_LABEL_KEYS.thu}`);
  assert.deepEqual(tree.root.findAllByType('Text').map((text) => text.props.children), ['mon', 'thu'].map((day) => `t:${WEEKDAY_SHORT_LABEL_KEYS[day]}`));
  assert.equal(tree.root.findAllByType('Pressable').length, 0);
});

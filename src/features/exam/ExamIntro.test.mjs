import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const require = createRequire(`${process.cwd()}/package.json`);
const React = require('react'), ts = require('typescript');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let entry;
const module = { exports: {} };
const code = ts.transpileModule(readFileSync('src/features/exam/ExamIntro.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
vm.runInNewContext(code, { module, exports: module.exports, require: name => {
  if (name === 'react-native') return { Text: 'Text', View: 'View', StyleSheet: { create: value => value } };
  if (name === 'react-i18next') return { useTranslation: () => ({ t: (key, data) => data ? `${key}:${data.count}` : key }) };
  if (name.endsWith('/application/certification')) return { getCertificationExamEntry: async () => entry() };
  if (name.endsWith('/components')) return { Button: 'Button', ErrorState: 'ErrorState', Icon: 'Icon', Screen: ({ children, footer }) => React.createElement('Screen', null, children, footer) };
  if (name.endsWith('/preferences')) return { useAppPreferences: () => ({ colors: {} }), useThemedStyles: () => new Proxy({}, { get: () => ({}) }) };
  if (name.endsWith('/theme')) return {};
  return require(name);
} });

async function mount(nextEntry) {
  entry = nextEntry;
  const calls = { left: 0, started: 0 };
  let tree;
  await act(async () => { tree = create(React.createElement(module.exports.ExamIntro, { onLeave: () => { calls.left += 1; }, onStart: () => { calls.started += 1; }, trackId: 'google-cloud-associate-cloud-engineer' })); });
  return { calls, tree, text: () => JSON.stringify(tree.toJSON()), close: async () => act(async () => tree.unmount()) };
}

test('a new exam shows its length and starts only after Start exam', async () => {
  const view = await mount(() => ({ kind: 'new', questionCount: 50, durationMinutes: 120 }));
  try {
    assert.equal(view.calls.started, 0);
    assert.match(view.text(), /examIntro\.questions:50 · examIntro\.minutes:120/);
    for (const key of ['examIntro.clock', 'examIntro.answers', 'examIntro.start', 'Not now']) assert.ok(view.text().includes(key), key);
    await act(async () => view.tree.root.findByProps({ testID: 'exam-intro-leave' }).props.onPress());
    assert.deepEqual(view.calls, { left: 1, started: 0 });
    await act(async () => view.tree.root.findByProps({ testID: 'exam-intro-start' }).props.onPress());
    assert.deepEqual(view.calls, { left: 1, started: 1 });
  } finally { await view.close(); }
});

test('a running exam continues without asking again', async () => {
  const view = await mount(() => ({ kind: 'running' }));
  try {
    assert.equal(view.calls.started, 1);
    assert.equal(view.tree.root.findAllByType('Button').length, 0);
  } finally { await view.close(); }
});

test('an exam that cannot be read offers the way back and starts nothing', async () => {
  const view = await mount(() => { throw new Error('missing'); });
  try {
    const error = view.tree.root.findByType('ErrorState');
    await act(async () => error.props.onActionPress());
    assert.deepEqual(view.calls, { left: 1, started: 0 });
  } finally { await view.close(); }
});

test('every certification exam waits for confirmation before its clock starts', () => {
  const screen = readFileSync('src/features/exam/ExamScreen.tsx', 'utf8');
  assert.match(screen, /if \(!startConfirmed\) return;\s+setReadState\(\{ kind: "pending"/);
  assert.match(screen, /: <ExamIntro key=\{route\.params\.trackId\}/);
});

test('exam intro copy exists in all seven locales', () => {
  const keys = ['examIntro.clock', 'examIntro.answers', 'examIntro.start', ...['questions', 'minutes'].flatMap(name => ['one', 'few', 'many', 'other'].map(form => `examIntro.${name}_${form}`))];
  for (const locale of ['de', 'en', 'es', 'et', 'fr', 'it', 'pl']) {
    const copy = JSON.parse(readFileSync(`src/locales/${locale}/common.json`, 'utf8'));
    for (const key of keys) assert.ok(copy[key]?.length > 0, `${locale}: ${key}`);
  }
});

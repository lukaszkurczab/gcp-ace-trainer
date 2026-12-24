// Mounts the complete production ProgressTab with real copy and projections; only native hosts are replaced.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import i18next from 'i18next';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
const { getTrackDisplay } = require('../../../domain/index.ts');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const hosts = names => Object.fromEntries(names.split(' ').map(name => [name, name]));

/** Loads ProgressTab. `ports` may replace single modules, for example to count projections. */
export function loadProgressTab({ locale = () => 'en', fontScale = 1, onDialog = () => {}, ports = {} } = {}) {
  const filename = resolve('src/features/home/tabs/ProgressTab.tsx'), localRequire = createRequire(filename), module = { exports: {} };
  const code = ts.transpileModule(readFileSync(filename, 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  const translators = new Map();
  const t = (language, namespace) => {
    const key = `${language}:${namespace}`;
    if (!translators.has(key)) translators.set(key, progressTranslator(language, namespace));
    return translators.get(key);
  };
  const replacements = {
    'react-native': { ...hosts('View Text Pressable'), StyleSheet: { create: value => value, hairlineWidth: 1 }, useWindowDimensions: () => ({ fontScale }) },
    'react-native-svg': { __esModule: true, default: 'Svg', ...hosts('Circle Line Polyline') },
    '../../../components': { ...hosts('Badge Button Card ErrorState Icon IconButton InfoBlock ListRow ProgressBar SectionLabel SkeletonShape TabScreenName'), useSkeletonGlassMotion: () => ({}) },
    '../../../components/SheetDialog': { showSheetDialog: onDialog },
    '../../../preferences': { useThemedStyles: () => ({}), useAppPreferences: () => ({ colors: { progress: {} }, locale: locale() }) },
    '../../../theme': {},
    'react-i18next': { useTranslation: namespace => ({ t: t(locale(), namespace) }) },
    // The readiness checklist has its own model tests.
    './ReadinessChecklistSection': { ReadinessChecklistSection: 'ReadinessChecklistSection' },
    ...ports,
  };
  vm.runInNewContext(code, { module, exports: module.exports, require: name => replacements[name] ?? localRequire(name) }, { filename });
  return module.exports.ProgressTab;
}

export function progressTranslator(locale, namespace) {
  const i18n = i18next.createInstance();
  const resources = { [locale]: { [namespace]: JSON.parse(readFileSync(resolve(`src/locales/${locale}/${namespace}.json`), 'utf8')) } };
  void i18n.init({ initAsync: false, lng: locale, fallbackLng: false, keySeparator: false, resources, interpolation: { escapeValue: false } });
  return i18n.getFixedT(locale, namespace);
}

export function renderProgress({ trackId, evidence, homePlan = null, activityRecords = [], locale = 'en', fontScale = 1, evidenceError = null }) {
  const calls = [], dialogs = [];
  const Progress = loadProgressTab({ locale: () => locale, fontScale, onDialog: (...args) => dialogs.push(args) });
  const handlers = Object.fromEntries(['onChangeTrack', 'onOpenActivity', 'onOpenActivityItem', 'onOpenChapter', 'onOpenGoal', 'onOpenPractice', 'onPracticeChapter', 'onHomePlanAction', 'onRetryHomePlan']
    .map(name => [name, (...args) => calls.push([name, ...args])]));
  let tree;
  act(() => { tree = create(React.createElement(Progress, { activeTrack: getTrackDisplay(trackId), evidence, evidenceError, homePlan, activityRecords, ...handlers })); });
  const all = () => tree.root.findAll(node => typeof node.type === 'string');
  const text = node => typeof node === 'string' ? node : [node.props.title, node.props.detail, node.props.description, node.props.body, node.type === 'Badge' ? node.props.label : null].filter(value => typeof value === 'string').join(' ') + node.children.map(text).join(' ');
  const byTestId = id => all().find(node => node.props.testID === id);
  return {
    calls, dialogs, byTestId, textOf: text,
    nodes: type => all().filter(node => node.type === type),
    text: () => all().length ? text(tree.root.findAll(node => typeof node.type === 'string')[0]) : '',
    press(id) { const node = typeof id === 'string' ? byTestId(id) : id; assert.ok(node, `${id} exists`); act(() => node.props.onPress()); },
    unmount: () => act(() => tree.unmount()),
  };
}

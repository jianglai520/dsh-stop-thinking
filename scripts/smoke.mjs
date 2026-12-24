/**
 * Headless smoke test: loads client.js under a stub `__ModuleLoader__`, applies
 * it against a fake Client context, renders both panel branches, and runs the
 * stop → follow-up path. No DSH install and no browser required.
 *
 *   node scripts/smoke.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(here, '..', 'client.js'), 'utf8');

const EXPECTED_ID = 'dsh-stop-thinking';
const checks = [];

function check(name, condition, detail) {
  checks.push({ name, ok: Boolean(condition), detail });
  if (!condition) throw new Error('check failed: ' + name + (detail === undefined ? '' : ' — ' + detail));
}

/* ---------------------------------------------------------------- browser stubs */

const styles = [];
const document = {
  head: { appendChild: (element) => styles.push(element) },
  createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
  querySelector: () => null,
};

const storage = new Map();
const window = {
  localStorage: {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, String(value)),
  },
  crypto: { randomUUID: () => 'uuid-fixed' },
  __ModuleLoader__: { load: (definition) => { window.__loaded = definition; } },
};

new Function('window', 'document', 'setTimeout', source)(window, document, setTimeout);

const loaded = window.__loaded ?? (() => { throw new Error('client.js never called __ModuleLoader__.load'); })();
check('module id matches package name', loaded.id === EXPECTED_ID, loaded.id);

/* ---------------------------------------------------------------- React stub */

function reactFor(expanded) {
  return {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState: (initial) => [expanded === undefined ? initial : expanded, () => {}],
    useSyncExternalStore: (subscribe, getSnapshot) => getSnapshot(),
    useEffect: () => {},
  };
}

/* ---------------------------------------------------------------- fake host */

function boot(expanded) {
  const module = loaded.factory((id) => {
    if (id === 'react') return reactFor(expanded);
    throw new Error('unexpected require: ' + id);
  });

  const store = (initial) => ({ getSnapshot: () => initial, subscribe: () => () => {} });
  const calls = [];
  const state = { shortcut: undefined, slot: undefined };

  const ctx = {
    effect(fn) { return fn(); },
    locale: { register: () => {}, bind: (ns) => (key) => ns + '.' + key, subscribe: () => () => {} },
    sessions: {
      list: store({ ids: ['s1'], byId: { s1: { retainedBy: { mainView: 1 } } } }),
      binding: (id) => ({
        session: {
          cancel: async () => { calls.push(['cancel', id]); return { ok: true }; },
          prompt: async (content, mode, signal, requestId) => {
            calls.push(['prompt', id, mode, content[0].text, requestId]);
            return { ok: true };
          },
        },
      }),
    },
    uiSession: { sessionStatus: store(new Map([['s1', { running: true }]])) },
    remote: { session: { cancel: async () => ({ ok: true }), prompt: async () => ({ ok: true }) } },
    shortcuts: { register: (command) => { state.shortcut = command; return () => {}; } },
    slots: {
      inject: (name, callback) => callback(),
      register: (options, Component) => { state.slot = { options, Component }; return () => {}; },
    },
  };

  module.apply(ctx);
  return { module, state, calls };
}

/* ---------------------------------------------------------------- assertions */

const { module, state, calls } = boot(false);

check('exports inject', Array.isArray(module.inject));
check('exports apply', typeof module.apply === 'function');
check('injects uiSession', module.inject.includes('uiSession'));
check('injects uiSession.sessionStatus sub-service', module.inject.includes('uiSession.sessionStatus'));
check('injects remote.session sub-service', module.inject.includes('remote.session'));
check('styles injected once', styles.length === 1 && styles[0].dataset.pluginCss === EXPECTED_ID);

check('slot name', state.slot.options.name === 'shell.overlay', state.slot.options.name);
check('slot id', state.slot.options.id === 'stop-thinking');
check('shortcut id', state.shortcut.id === 'stop-thinking.stop');
check(
  'shortcut covers every platform',
  ['desktop:macos', 'desktop:windows', 'desktop:linux', 'web:macos', 'web:windows', 'web:linux'].every((key) => {
    const binding = state.shortcut.defaults[key];
    return binding !== undefined && binding.code === 'Escape' && binding.modifiers[0] === 'shift';
  }),
);

const collapsed = state.slot.Component();
check('collapsed pill', collapsed.children[0].props.className === 'stp-pill');
check('pill is live', collapsed.children[0].props['data-live'] === '');

const card = boot(true).state.slot.Component();
const cardElement = card.children[0];
check('expanded card', cardElement.props.className === 'stp-card');
const parts = cardElement.children.filter(Boolean).map((child) => (child.props && child.props.className) || (typeof child === 'string' ? child : ''));
check('card has stop button', parts.includes('stp-stop'), parts.join('|'));
check('card has two switches', parts.filter((part) => part === 'stp-row').length === 2);
check('card shows the shortcut hint', parts.includes('stp-hint'));

check('modal blocks the shortcut', state.shortcut.resolve({ modal: 'settings' }).status === 'pass');
const resolved = state.shortcut.resolve({ modal: null });
check('page resolves handled', resolved.status === 'handled');
await resolved.run();
await new Promise((resolve) => setTimeout(resolve, 400));

const sequence = calls.filter((call) => call[0] === 'cancel' || call[0] === 'prompt');
check('cancel then follow-up', sequence.length === 2, JSON.stringify(sequence));
check('cancel targets the main session', sequence[0][0] === 'cancel' && sequence[0][1] === 's1');
check('follow-up is queued', sequence[1][0] === 'prompt' && sequence[1][2] === 'queue');
check('follow-up asks for a direct answer', sequence[1][3].includes('直接回答'), sequence[1][3]);

/* ---------------------------------------------------------------- multiple conversations */

function findByClass(node, className) {
  if (node === undefined || node === null) return undefined;
  if (node.props !== undefined && node.props.className === className) return node;
  for (const child of node.children || []) {
    const found = findByClass(child, className);
    if (found !== undefined) return found;
  }
  return undefined;
}

/**
 * A stub with three conversations and an explicit `uiSession.adapter.current`
 * (the main-view binding). `a` is visible and running, `b` is running in the
 * background, `c` is idle.
 */
function bootMulti(expanded) {
  const module = loaded.factory((id) => {
    if (id === 'react') return reactFor(expanded);
    throw new Error('unexpected require: ' + id);
  });

  const calls = [];
  const byId = {
    a: { retainedBy: { mainView: 1 }, running: true, displayTitle: 'Conversation A' },
    b: { retainedBy: { mainView: 0 }, running: true, displayTitle: 'Conversation B' },
    c: { retainedBy: { mainView: 0 }, running: false, displayTitle: 'Conversation C' },
  };
  const list = { getSnapshot: () => ({ ids: ['a', 'b', 'c'], byId }), subscribe: () => () => {} };
  const status = {
    getSnapshot: () => new Map([['a', { running: true }], ['b', { running: true }]]),
    subscribe: () => () => {},
  };

  const visible = { key: 'a' };
  const currentListeners = new Set();
  const adapterCurrent = {
    getSnapshot: () => ({ key: visible.key }),
    subscribe: (listener) => { currentListeners.add(listener); return () => currentListeners.delete(listener); },
  };

  const slot = { options: undefined, Component: undefined };
  const ctx = {
    effect(fn) { return fn(); },
    locale: { register: () => {}, bind: (ns) => (key) => ns + '.' + key, subscribe: () => () => {} },
    sessions: {
      list,
      binding: (id) => ({
        session: {
          cancel: async () => { calls.push(['cancel', id]); return { ok: true }; },
          prompt: async (content, mode) => { calls.push(['prompt', id, mode]); return { ok: true }; },
        },
      }),
    },
    uiSession: { sessionStatus: status, adapter: { current: adapterCurrent } },
    remote: { session: { cancel: async () => ({ ok: true }), prompt: async () => ({ ok: true }) } },
    shortcuts: { register: () => () => {} },
    slots: {
      inject: (name, callback) => callback(),
      register: (options, Component) => { slot.options = options; slot.Component = Component; return () => {}; },
    },
  };

  module.apply(ctx);
  const trigger = () => { for (const listener of [...currentListeners]) listener(); };
  return { calls, visible, trigger, render: () => slot.Component() };
}

/* The pill must follow the conversation being viewed, not "any running session". */
const pill = bootMulti(false);
const livePill = pill.render();
check('pill live while the viewed conversation is running', livePill.children[0].props['data-live'] === '');

pill.visible.key = 'c';
pill.trigger();
const idlePill = pill.render();
check('pill idle once the viewed conversation is idle', idlePill.children[0].props['data-live'] === undefined);
check('idle pill flags background runners', idlePill.children[0].props['data-other'] === '');
const badge = idlePill.children[0].children.find((child) => child !== null && child !== undefined && child.props !== undefined && child.props.className === 'stp-sec');
check('idle pill counts both background runners', badge !== undefined && badge.children[0] === '2', badge === undefined ? 'no badge' : badge.children[0]);

/* The card must list each running conversation with its own stop button. */
const card2 = bootMulti(true).render();
const cardElement2 = card2.children[0];
const items = [];
(function walk(node) {
  if (node === undefined || node === null) return;
  if (node.props !== undefined && node.props.className === 'stp-item') items.push(node);
  for (const child of node.children || []) walk(child);
})(cardElement2);
check('card lists the one other running conversation', items.length === 1, 'items=' + items.length);
const mini = findByClass(items[0], 'stp-mini');
check('background conversation has its own stop button', mini !== undefined);

/* Stopping a background conversation must target exactly that conversation. */
const stopBoot = bootMulti(true);
const stopMini = findByClass(stopBoot.render().children[0], 'stp-mini');
await stopMini.props.onClick();
await new Promise((resolve) => setTimeout(resolve, 400));
check('mini stop cancels the background conversation', stopBoot.calls.some((call) => call[0] === 'cancel' && call[1] === 'b'), JSON.stringify(stopBoot.calls));
check('mini stop never touches the viewed conversation', !stopBoot.calls.some((call) => call[0] === 'cancel' && call[1] === 'a'), JSON.stringify(stopBoot.calls));

for (const entry of checks) console.log('ok  ' + entry.name);
console.log('\n' + checks.length + ' checks passed');
process.exit(0);

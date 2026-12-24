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
const windowListeners = new Map();
const window = {
  localStorage: {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, String(value)),
  },
  crypto: { randomUUID: () => 'uuid-fixed' },
  __ModuleLoader__: { load: (definition) => { window.__loaded = definition; } },
  addEventListener: (type, listener) => {
    if (!windowListeners.has(type)) windowListeners.set(type, new Set());
    windowListeners.get(type).add(listener);
  },
  removeEventListener: (type, listener) => {
    if (windowListeners.has(type)) windowListeners.get(type).delete(listener);
  },
};

function emitWindow(type) {
  for (const listener of [...(windowListeners.get(type) || [])]) listener();
}

new Function('window', 'document', 'setTimeout', source)(window, document, setTimeout);

const loaded = window.__loaded ?? (() => { throw new Error('client.js never called __ModuleLoader__.load'); })();
check('module id matches package name', loaded.id === EXPECTED_ID, loaded.id);

/* ---------------------------------------------------------------- React stub */

function reactFor(expanded, onSetState) {
  return {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState: (initial) => [
      expanded === undefined ? initial : expanded,
      (value) => {
        if (onSetState !== undefined) onSetState(value);
      },
    ],
    useSyncExternalStore: (subscribe, getSnapshot) => getSnapshot(),
    useEffect: () => {},
  };
}

/* ---------------------------------------------------------------- fake host */

function boot(expanded, onSetState) {
  const module = loaded.factory((id) => {
    if (id === 'react') return reactFor(expanded, onSetState);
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
check('card explains dragging', parts.filter((part) => part === 'stp-hint').length === 2, parts.join('|'));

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

/* ---------------------------------------------------------------- dragging the overlay */

const POSITION_KEY = 'dsh.stop-thinking.position';

storage.set(POSITION_KEY, JSON.stringify({ left: 123, top: 45 }));
const restored = boot(false).state.slot.Component();
check('saved position restores the pill', restored.props.style.left === '123px' && restored.props.style.top === '45px', JSON.stringify(restored.props.style));
check('restored pill drops the default anchoring', restored.props.style.right === 'auto' && restored.props.style.transform === 'none', JSON.stringify(restored.props.style));
storage.delete(POSITION_KEY);

storage.set(POSITION_KEY, '{oops');
const fallback = boot(false).state.slot.Component();
check('malformed saved position falls back to the default spot', fallback.props.style === undefined, JSON.stringify(fallback.props.style));
storage.delete(POSITION_KEY);

/* Fake DOM pieces for the overlay, its containing block and the pill handle. */
const dragParent = {
  clientWidth: 1000,
  clientHeight: 800,
  clientLeft: 0,
  clientTop: 0,
  scrollLeft: 0,
  scrollTop: 0,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 800 }),
};
const dragRoot = {
  offsetParent: dragParent,
  parentElement: dragParent,
  getBoundingClientRect: () => ({ left: 946, top: 380, width: 40, height: 40 }),
  closest: (selector) => (selector === '.stp-root' ? dragRoot : null),
};
const dragPill = {
  closest: (selector) => {
    if (selector === '[data-stp-drag]') return dragPill;
    if (selector === 'button,input,select,textarea,a,label') return dragPill;
    if (selector === '.stp-root') return dragRoot;
    return null;
  },
  setPointerCapture: () => {},
  releasePointerCapture: () => {},
};

const openedByClick = [];
const clickBoot = boot(false, (value) => openedByClick.push(value));
const clickView = clickBoot.state.slot.Component();
check(
  'pill exposes a drag handle',
  clickView.children[0].props['data-stp-drag'] === '' && typeof clickView.children[0].props.onPointerDown === 'function',
);
check(
  'pill root handles pointer move/up/cancel',
  typeof clickView.props.onPointerMove === 'function' && typeof clickView.props.onPointerUp === 'function' && typeof clickView.props.onPointerCancel === 'function',
);
clickView.children[0].props.onPointerDown({ button: 0, pointerId: 7, clientX: 500, clientY: 400, target: dragPill });
clickView.props.onPointerMove({ pointerId: 7, clientX: 497, clientY: 398 });
check('movement below the threshold keeps the default spot', clickBoot.state.slot.Component().props.style === undefined);
clickView.children[0].props.onClick();
check('a plain click opens the panel', openedByClick.length === 1 && openedByClick[0] === true, JSON.stringify(openedByClick));

const openedByDrag = [];
const dragBoot = boot(false, (value) => openedByDrag.push(value));
const dragRender = () => dragBoot.state.slot.Component();
const startView = dragRender();
startView.children[0].props.onPointerDown({ button: 0, pointerId: 7, clientX: 500, clientY: 400, target: dragPill });
startView.props.onPointerMove({ pointerId: 7, clientX: 480, clientY: 390 });
let movedView = dragRender();
check(
  'dragging moves the pill by the pointer delta',
  movedView.props.style.left === '926px' && movedView.props.style.top === '370px',
  JSON.stringify(movedView.props.style),
);
startView.props.onPointerMove({ pointerId: 7, clientX: 5000, clientY: 5000 });
movedView = dragRender();
check(
  'dragging is clamped to the frame',
  movedView.props.style.left === '960px' && movedView.props.style.top === '760px',
  JSON.stringify(movedView.props.style),
);
startView.props.onPointerMove({ pointerId: 7, clientX: 480, clientY: 390 });
startView.props.onPointerUp({ pointerId: 7 });
check('dragged position is persisted', storage.get(POSITION_KEY) === JSON.stringify({ left: 926, top: 370 }), storage.get(POSITION_KEY));

const afterDrag = dragRender();
afterDrag.children[0].props.onClick();
check('the click after a drag does not open the panel', openedByDrag.length === 0, JSON.stringify(openedByDrag));
afterDrag.children[0].props.onClick();
check('the next deliberate click opens the panel', openedByDrag.length === 1 && openedByDrag[0] === true, JSON.stringify(openedByDrag));

const reloaded = boot(false).state.slot.Component();
check(
  'a reload restores the dragged position',
  reloaded.props.style.left === '926px' && reloaded.props.style.top === '370px',
  JSON.stringify(reloaded.props.style),
);

/* A smaller frame pulls a saved position back inside it. */
document.querySelector = (selector) => (selector === '.stp-root' ? dragRoot : null);
dragParent.clientWidth = 500;
dragParent.clientHeight = 400;
emitWindow('resize');
const resized = dragRender();
check(
  'a resize pulls the overlay back inside the frame',
  resized.props.style.left === '460px' && resized.props.style.top === '360px' && storage.get(POSITION_KEY) === JSON.stringify({ left: 460, top: 360 }),
  JSON.stringify(resized.props.style) + ' / ' + storage.get(POSITION_KEY),
);
dragParent.clientWidth = 1000;
dragParent.clientHeight = 800;
document.querySelector = () => null;
storage.delete(POSITION_KEY);

/* The card's title bar is the drag handle; its ✕ button must stay a plain click. */
const expandedBoot = boot(true);
const expandedRender = () => expandedBoot.state.slot.Component();
const expandedView = expandedRender();
const headerProps = expandedView.children[0].children[0].props;
check('card header is a drag handle', headerProps['data-stp-drag'] === '' && typeof headerProps.onPointerDown === 'function');
const dragHeader = {
  closest: (selector) => {
    if (selector === '[data-stp-drag]') return dragHeader;
    if (selector === '.stp-root') return dragRoot;
    return null;
  },
};
headerProps.onPointerDown({ button: 0, pointerId: 9, clientX: 100, clientY: 100, target: dragHeader });
expandedView.props.onPointerMove({ pointerId: 9, clientX: 80, clientY: 70 });
const expandedMoved = expandedRender();
check(
  'dragging the card header moves the card',
  expandedMoved.props.style.left === '926px' && expandedMoved.props.style.top === '350px',
  JSON.stringify(expandedMoved.props.style),
);
expandedMoved.props.onPointerUp({ pointerId: 9 });
check('card position is persisted', storage.get(POSITION_KEY) === JSON.stringify({ left: 926, top: 350 }), storage.get(POSITION_KEY));

const dragClose = {
  closest: (selector) => {
    if (selector === '[data-stp-drag]') return dragHeader;
    if (selector === 'button,input,select,textarea,a,label') return dragClose;
    return null;
  },
};
headerProps.onPointerDown({ button: 0, pointerId: 11, clientX: 100, clientY: 100, target: dragClose });
expandedMoved.props.onPointerMove({ pointerId: 11, clientX: 400, clientY: 400 });
const afterClosePress = expandedRender();
check(
  'the close button does not start a drag',
  afterClosePress.props.style.left === '926px' && afterClosePress.props.style.top === '350px',
  JSON.stringify(afterClosePress.props.style),
);
storage.delete(POSITION_KEY);

for (const entry of checks) console.log('ok  ' + entry.name);
console.log('\n' + checks.length + ' checks passed');
process.exit(0);

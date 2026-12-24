window.__ModuleLoader__.load({
  id: 'dsh-stop-thinking',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    /** Locale namespace this bundle registers. */
    const NS = 'stop-thinking';
    /** localStorage key holding the two behaviour switches. */
    const SETTINGS_KEY = 'dsh.stop-thinking.settings';
    /** Sent as the follow-up prompt when "ask for a direct answer" is on. */
    const RESEND_TEXT = '直接回答，不要展开推理过程。';
    /** Fully-qualified id used for the injected stylesheet. */
    const STYLE_ID = 'dsh-stop-thinking';

    const DEFAULTS = { autoStop: false, autoStopSec: 90, resend: true };

    const zh = {
      title: '停止思考',
      settings: '设置',
      collapse: '收起',
      idle: '当前对话空闲',
      running: '正在思考',
      stop: '立即停止',
      stopping: '正在停止…',
      autoStop: '超时自动掐断',
      autoStopUnit: '秒',
      resend: '停止后追问「直接回答」',
      shortcut: '快捷键',
      stopped: '已请求中断',
      noSession: '没有可中断的会话',
      failed: '操作失败',
      current: '当前对话',
      others: '其他正在运行的对话',
      noOthers: '没有其他正在运行的对话',
      stopOne: '停',
      othersBadge: '个对话在思考',
    };

    const en = {
      title: 'Stop thinking',
      settings: 'Settings',
      collapse: 'Collapse',
      idle: 'Current conversation idle',
      running: 'Thinking',
      stop: 'Stop now',
      stopping: 'Stopping…',
      autoStop: 'Auto-cut when overthinking',
      autoStopUnit: 's',
      resend: 'Ask for a direct answer after stopping',
      shortcut: 'Shortcut',
      stopped: 'Interrupt requested',
      noSession: 'No session to interrupt',
      failed: 'Action failed',
      current: 'Current conversation',
      others: 'Other running conversations',
      noOthers: 'No other conversation is running',
      stopOne: 'Stop',
      othersBadge: 'conversations thinking',
    };

    const CSS = [
      '.stp-root{position:absolute;right:14px;top:50%;transform:translateY(-50%);z-index:25;',
      'font-family:inherit;font-size:13px;color:inherit;pointer-events:auto;line-height:1.4}',
      '.stp-pill{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;',
      'width:40px;min-height:40px;padding:7px 0;border-radius:20px;cursor:pointer;color:inherit;',
      'border:.5px solid var(--dsw-alias-border-l3,rgba(128,134,150,.38));',
      'background:var(--dsw-alias-bg-base,Canvas);box-shadow:0 2px 10px rgba(0,0,0,.12);',
      'opacity:.7;transition:opacity .16s ease,transform .16s ease}',
      '.stp-pill:hover{opacity:1;transform:scale(1.05)}',
      '.stp-pill:focus-visible{outline:2px solid var(--dsw-alias-state-focus,#4c8dff);outline-offset:2px}',
      '.stp-ico{width:10px;height:10px;border-radius:2.5px;background:currentColor;opacity:.5}',
      '.stp-pill[data-live]{opacity:1;border-color:var(--dsw-alias-state-error,#e5484d)}',
      '.stp-pill[data-live] .stp-ico{background:var(--dsw-alias-state-error,#e5484d);opacity:1;',
      'animation:stp-pulse 1.5s ease-in-out infinite}',
      '.stp-pill[data-other]{opacity:.95;border-color:var(--dsw-alias-state-warning,#f5a524)}',
      '.stp-pill[data-other] .stp-ico{background:var(--dsw-alias-state-warning,#f5a524);opacity:.9}',
      '.stp-pill[data-other] .stp-sec{opacity:.9;color:var(--dsw-alias-state-warning,#f5a524)}',
      '.stp-sec{font-size:9px;line-height:1;opacity:.65;font-variant-numeric:tabular-nums}',
      '@keyframes stp-pulse{0%,100%{opacity:1}50%{opacity:.3}}',
      '@media (prefers-reduced-motion:reduce){.stp-pill[data-live] .stp-ico{animation:none}}',
      '.stp-card{display:flex;flex-direction:column;gap:9px;width:266px;padding:12px;border-radius:14px;',
      'border:.5px solid var(--dsw-alias-border-l3,rgba(128,134,150,.38));',
      'background:var(--dsw-alias-bg-base,Canvas);box-shadow:0 10px 32px rgba(0,0,0,.18)}',
      '.stp-head{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.stp-title{font-size:13px;font-weight:600}',
      '.stp-x{border:none;background:transparent;color:inherit;opacity:.5;cursor:pointer;',
      'font-size:12px;padding:2px 5px;border-radius:6px;font-family:inherit}',
      '.stp-x:hover{opacity:1;background:color-mix(in srgb,currentColor 12%,transparent)}',
      '.stp-stat{display:flex;align-items:center;gap:6px;font-size:12px;opacity:.7;',
      'font-variant-numeric:tabular-nums}',
      '.stp-stat[data-live]{opacity:1}',
      '.stp-dot{width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.4;flex:none}',
      '.stp-stat[data-live] .stp-dot{background:var(--dsw-alias-state-error,#e5484d);opacity:1}',
      '.stp-dot[data-live]{background:var(--dsw-alias-state-error,#e5484d);opacity:1}',
      '.stp-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.stp-time{flex:none;font-variant-numeric:tabular-nums;opacity:.75}',
      '.stp-stop{padding:8px 10px;border-radius:9px;font-family:inherit;font-size:12.5px;font-weight:600;',
      'cursor:pointer;color:var(--dsw-alias-state-error,#e5484d);',
      'border:.5px solid var(--dsw-alias-state-error,#e5484d);',
      'background:color-mix(in srgb,var(--dsw-alias-state-error,#e5484d) 12%,transparent)}',
      '.stp-stop:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error,#e5484d) 20%,transparent)}',
      '.stp-stop:disabled{opacity:.4;cursor:default;color:inherit;border-color:var(--dsw-alias-border-l3,rgba(128,134,150,.38));background:transparent}',
      '.stp-sub{font-size:11px;opacity:.5;margin-top:2px}',
      '.stp-item{display:flex;align-items:center;gap:6px;font-size:12px}',
      '.stp-item .stp-name{opacity:.9}',
      '.stp-mini{flex:none;border:.5px solid var(--dsw-alias-border-l3,rgba(128,134,150,.38));',
      'border-radius:7px;background:transparent;color:inherit;opacity:.75;cursor:pointer;',
      'font-family:inherit;font-size:11px;padding:2px 7px}',
      '.stp-mini:hover:not(:disabled){opacity:1;color:var(--dsw-alias-state-error,#e5484d);',
      'border-color:var(--dsw-alias-state-error,#e5484d)}',
      '.stp-mini:disabled{opacity:.35;cursor:default}',
      '.stp-row{display:flex;align-items:center;gap:6px;font-size:12px;opacity:.92;cursor:pointer}',
      '.stp-row input[type=checkbox]{margin:0;accent-color:var(--dsw-alias-state-error,#e5484d)}',
      '.stp-num{width:50px;padding:2px 5px;border-radius:6px;font-family:inherit;font-size:12px;color:inherit;',
      'background:transparent;border:.5px solid var(--dsw-alias-border-l3,rgba(128,134,150,.38))}',
      '.stp-hint{font-size:11px;opacity:.5}',
      '.stp-note{font-size:11px;opacity:.6}',
      '.stp-err{font-size:11px;color:var(--dsw-alias-state-error,#e5484d);word-break:break-word}',
    ].join('');

    /** Minimal external store: one immutable snapshot, notified on real change. */
    function createStore(initial) {
      let value = initial;
      const listeners = new Set();
      return {
        getSnapshot: () => value,
        subscribe(listener) {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
        set(next) {
          if (next === value) return;
          value = next;
          for (const listener of [...listeners]) listener();
        },
      };
    }

    function clampInt(raw, min, max, fallback) {
      const value = Math.round(Number(raw));
      if (!isFinite(value)) return fallback;
      return Math.min(max, Math.max(min, value));
    }

    function loadSettings() {
      try {
        const raw = window.localStorage.getItem(SETTINGS_KEY);
        if (raw === null) return { ...DEFAULTS };
        const parsed = JSON.parse(raw);
        return {
          autoStop: parsed.autoStop === true,
          autoStopSec: clampInt(parsed.autoStopSec, 10, 600, DEFAULTS.autoStopSec),
          resend: parsed.resend !== false,
        };
      } catch (error) {
        return { ...DEFAULTS };
      }
    }

    function saveSettings(settings) {
      try {
        window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      } catch (error) {
        /* A denied localStorage leaves the switches session-scoped. */
      }
    }

    function resolvedTimeZone() {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone;
      } catch (error) {
        return undefined;
      }
    }

    function newRequestId() {
      const crypto = window.crypto;
      if (crypto !== undefined && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
      return 'stop-thinking-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    }

    /** Required Client services: slot space, session control, status, shortcuts, locale. */
    const inject = ['slots', 'sessions', 'uiSession', 'uiSession.sessionStatus', 'remote', 'remote.session', 'locale', 'shortcuts'];

    function apply(ctx) {
      const sessions = ctx.sessions;
      const uiSession = ctx.uiSession;
      /**
       * Since DSH 0.2.3-alpha `sessionStatus` is a separate Cordis sub-service
       * (`uiSession.sessionStatus`, a `Map<sessionId, { running, … }>` provided by
       * @deepseek-ai/dsh-client-ui-session-status), so it must be declared in the
       * inject array above; reading it as a plain `uiSession` field throws
       * `cannot get property "uiSession.sessionStatus" without inject`.
       * `remote.session` is declared the same way for the stop/prompt fallback path.
       */
      const sessionStatus = uiSession.sessionStatus;

      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'stop-thinking: dictionaries');
      const t = ctx.locale.bind(NS);

      ctx.effect(() => {
        const element = document.createElement('style');
        element.dataset.pluginCss = STYLE_ID;
        element.textContent = CSS;
        document.head.appendChild(element);
        return () => {
          element.remove();
        };
      }, 'stop-thinking: styles');

      let settings = loadSettings();
      const store = createStore({
        /** The conversation the pill speaks for: the one the main view is showing. */
        sessionId: undefined,
        title: undefined,
        running: false,
        elapsed: 0,
        /** Every other conversation that is thinking right now. */
        others: [],
        /** Conversations with a stop request in flight. */
        stoppingIds: [],
        note: null,
        error: null,
        settings,
        shortcut: false,
        tick: 0,
      });

      /** Per-conversation run clocks: sessionId -> timestamp of that turn's start. */
      const runStartedAt = new Map();
      /** Conversations whose auto-cut already fired, so it fires once per run. */
      const autoArmed = new Set();
      /** Conversations with a stop request in flight. */
      const stoppingIds = new Set();

      function statusTable() {
        const snapshot = sessionStatus !== undefined && sessionStatus !== null && typeof sessionStatus.getSnapshot === 'function'
          ? sessionStatus.getSnapshot()
          : undefined;
        return snapshot instanceof Map ? snapshot : new Map();
      }

      function sessionRow(id) {
        const byId = (sessions.list.getSnapshot() || {}).byId || {};
        return byId[id];
      }

      function isRunning(id) {
        if (id === undefined || id === null) return false;
        const status = statusTable();
        if (status.has(id)) {
          const entry = status.get(id);
          return entry !== undefined && entry !== null && entry.running === true;
        }
        const row = sessionRow(id);
        return row !== undefined && row !== null && row.running === true;
      }

      function titleOf(id) {
        const row = sessionRow(id);
        if (row === undefined || row === null) return undefined;
        if (typeof row.displayTitle === 'string' && row.displayTitle !== '') return row.displayTitle;
        if (typeof row.title === 'string' && row.title !== '') return row.title;
        return id;
      }

      /**
       * The conversation the main view is showing right now.
       *
       * `uiSession.adapter.current` is the renderer-facing binding of that
       * conversation: its `key` is the session id, and it is republished
       * whenever the user switches conversations.
       */
      function currentSessionId() {
        const adapter = uiSession !== undefined && uiSession !== null ? uiSession.adapter : undefined;
        if (adapter !== undefined && adapter !== null) {
          const current = adapter.current;
          if (current !== undefined && current !== null && typeof current.getSnapshot === 'function') {
            const snapshot = current.getSnapshot();
            if (snapshot !== undefined && snapshot !== null && typeof snapshot.key === 'string' && snapshot.key !== '') {
              return snapshot.key;
            }
          }
        }
        // Fallback: DSH's own convention for "the session the main view shows".
        const byId = (sessions.list.getSnapshot() || {}).byId || {};
        for (const id of Object.keys(byId)) {
          const row = byId[id];
          if (row !== undefined && row !== null && row.retainedBy !== undefined && row.retainedBy !== null && (row.retainedBy.mainView || 0) > 0) {
            return id;
          }
        }
        return undefined;
      }

      /** Every conversation that is thinking right now, the visible one included. */
      function runningSessionIds() {
        const status = statusTable();
        const byId = (sessions.list.getSnapshot() || {}).byId || {};
        const ids = new Set();
        for (const [id, entry] of status) {
          if (entry !== undefined && entry !== null && entry.running === true) ids.add(id);
        }
        for (const id of Object.keys(byId)) {
          if (ids.has(id)) continue;
          const row = byId[id];
          if (row !== undefined && row !== null && row.running === true) ids.add(id);
        }
        return ids;
      }

      function sameOthers(a, b) {
        if (a.length !== b.length) return false;
        for (let index = 0; index < a.length; index += 1) {
          if (a[index].id !== b[index].id) return false;
          if (a[index].elapsed !== b[index].elapsed) return false;
          if (a[index].title !== b[index].title) return false;
        }
        return true;
      }

      function sameIds(a, b) {
        if (a.length !== b.length) return false;
        for (let index = 0; index < a.length; index += 1) if (a[index] !== b[index]) return false;
        return true;
      }

      function publish() {
        const now = Date.now();
        const runningIds = runningSessionIds();

        // Every conversation keeps its own clock; it starts with that turn.
        for (const id of runningIds) if (!runStartedAt.has(id)) runStartedAt.set(id, now);
        for (const id of [...runStartedAt.keys()]) if (!runningIds.has(id)) runStartedAt.delete(id);

        const elapsedOf = (id) => {
          const started = runStartedAt.get(id);
          return started === undefined ? 0 : Math.max(0, Math.floor((now - started) / 1000));
        };

        const visibleId = currentSessionId();
        const visibleRunning = visibleId !== undefined && runningIds.has(visibleId);

        const others = [];
        for (const id of runningIds) {
          if (id === visibleId) continue;
          others.push({ id, title: titleOf(id), elapsed: elapsedOf(id) });
        }
        others.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

        const current = store.getSnapshot();
        const next = {
          ...current,
          sessionId: visibleId,
          title: visibleId === undefined ? undefined : titleOf(visibleId),
          running: visibleRunning,
          elapsed: visibleRunning ? elapsedOf(visibleId) : 0,
          others,
          stoppingIds: [...stoppingIds],
        };
        if (
          current.sessionId !== next.sessionId ||
          current.title !== next.title ||
          current.running !== next.running ||
          current.elapsed !== next.elapsed ||
          !sameOthers(current.others, next.others) ||
          !sameIds(current.stoppingIds, next.stoppingIds)
        ) {
          store.set(next);
        }

        // The auto-cut watches the conversation on screen: the one being read.
        if (visibleRunning && settings.autoStop && !autoArmed.has(visibleId) && next.elapsed >= settings.autoStopSec) {
          autoArmed.add(visibleId);
          stop('auto', visibleId);
        }
        for (const id of [...autoArmed]) if (!runningIds.has(id)) autoArmed.delete(id);
      }

      function patch(next) {
        store.set({ ...store.getSnapshot(), ...next });
      }

      /** Cancel one specific conversation's turn, then optionally queue the follow-up. */
      async function stop(source, sessionId) {
        const id = sessionId !== undefined && sessionId !== null ? sessionId : currentSessionId();
        if (id === undefined) {
          patch({ note: t('noSession'), error: null });
          return;
        }
        if (stoppingIds.has(id)) return;
        stoppingIds.add(id);
        patch({ stoppingIds: [...stoppingIds], error: null, note: null });
        let failure = null;
        try {
          const binding = sessions.binding(id);
          if (binding !== undefined && binding !== null && binding.session !== undefined) {
            const result = await binding.session.cancel();
            if (result !== undefined && result !== null && result.ok === false) failure = result.error;
          } else {
            const result = await ctx.remote.session.cancel({ sessionId: id });
            if (result !== undefined && result !== null && result.ok === false) failure = result.error;
          }
        } catch (error) {
          failure = error;
        }
        stoppingIds.delete(id);
        if (failure !== null && failure !== undefined) {
          patch({ stoppingIds: [...stoppingIds], error: describe(failure) });
          return;
        }
        const label = titleOf(id);
        patch({
          stoppingIds: [...stoppingIds],
          note: source === 'auto' ? t('stopped') + ' · ' + settings.autoStopSec + 's' : t('stopped') + (label === undefined ? '' : ' · ' + label),
        });
        if (settings.resend) await askDirectAnswer(id);
      }

      /** Queue the follow-up after the abort has been accepted. */
      async function askDirectAnswer(id) {
        const content = [{ type: 'text', text: RESEND_TEXT }];
        const requestId = newRequestId();
        try {
          await delay(250);
          const binding = sessions.binding(id);
          if (binding !== undefined && binding !== null && binding.session !== undefined) {
            const result = await binding.session.prompt(content, 'queue', undefined, requestId);
            if (result !== undefined && result !== null && result.ok === false) patch({ error: describe(result.error) });
            return;
          }
          const result = await ctx.remote.session.prompt({
            requestId,
            sessionId: id,
            mode: 'queue',
            content,
            clientTimeZone: resolvedTimeZone(),
          });
          if (result !== undefined && result !== null && result.ok === false) patch({ error: describe(result.error) });
        } catch (error) {
          patch({ error: describe(error) });
        }
      }

      function updateSetting(key, raw) {
        const next = { ...settings };
        if (key === 'autoStopSec') next.autoStopSec = clampInt(raw, 10, 600, DEFAULTS.autoStopSec);
        else next[key] = raw === true;
        settings = next;
        saveSettings(settings);
        patch({ settings });
      }

      /** Follow the main-view binding so the panel switches with the conversation. */
      function subscribeCurrent(listener) {
        const adapter = uiSession !== undefined && uiSession !== null ? uiSession.adapter : undefined;
        const current = adapter !== undefined && adapter !== null ? adapter.current : undefined;
        if (current === undefined || current === null || typeof current.subscribe !== 'function') return () => {};
        return current.subscribe(listener);
      }

      function Panel() {
        const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
        const [open, setOpen] = React.useState(false);
        const live = state.running;
        const otherCount = state.others.length;
        const stoppingCurrent = state.stoppingIds.includes(state.sessionId);

        if (!open) {
          const pillTitle = live
            ? t('running') + ' · ' + state.elapsed + 's'
            : otherCount > 0
              ? otherCount + ' ' + t('othersBadge')
              : t('idle');
          return h(
            'div',
            { className: 'stp-root' },
            h(
              'button',
              {
                type: 'button',
                className: 'stp-pill',
                'data-live': live ? '' : undefined,
                'data-other': !live && otherCount > 0 ? '' : undefined,
                title: pillTitle,
                'aria-label': pillTitle,
                onClick: () => setOpen(true),
              },
              h('span', { className: 'stp-ico' }),
              live ? h('span', { className: 'stp-sec' }, String(state.elapsed)) : otherCount > 0 ? h('span', { className: 'stp-sec' }, String(otherCount)) : null,
            ),
          );
        }

        return h(
          'div',
          { className: 'stp-root' },
          h(
            'div',
            { className: 'stp-card', role: 'group', 'aria-label': t('title') },
            h(
              'div',
              { className: 'stp-head' },
              h('span', { className: 'stp-title' }, t('title')),
              h(
                'button',
                { type: 'button', className: 'stp-x', title: t('collapse'), 'aria-label': t('collapse'), onClick: () => setOpen(false) },
                '✕',
              ),
            ),
            h(
              'div',
              { className: 'stp-stat', 'data-live': live ? '' : undefined },
              h('span', { className: 'stp-dot' }),
              h('span', { className: 'stp-name', title: state.title }, state.title !== undefined ? state.title : t('current')),
              h('span', { className: 'stp-time' }, live ? t('running') + ' · ' + state.elapsed + 's' : t('idle')),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'stp-stop',
                disabled: !live || stoppingCurrent,
                onClick: () => stop('button', state.sessionId),
              },
              stoppingCurrent ? t('stopping') : t('stop'),
            ),
            otherCount > 0 ? h('div', { className: 'stp-sub' }, t('others')) : null,
            ...state.others.map((entry) => {
              const busy = state.stoppingIds.includes(entry.id);
              return h(
                'div',
                { className: 'stp-item', key: entry.id },
                h('span', { className: 'stp-dot', 'data-live': '' }),
                h('span', { className: 'stp-name', title: entry.title }, entry.title !== undefined ? entry.title : entry.id),
                h('span', { className: 'stp-time' }, entry.elapsed + 's'),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'stp-mini',
                    disabled: busy,
                    title: t('stop'),
                    onClick: () => stop('button', entry.id),
                  },
                  busy ? t('stopping') : t('stopOne'),
                ),
              );
            }),
            h(
              'label',
              { className: 'stp-row' },
              h('input', {
                type: 'checkbox',
                checked: state.settings.autoStop === true,
                onChange: (event) => updateSetting('autoStop', event.target.checked),
              }),
              h('span', null, t('autoStop')),
              h('input', {
                type: 'number',
                className: 'stp-num',
                min: 10,
                max: 600,
                step: 10,
                value: String(state.settings.autoStopSec),
                disabled: state.settings.autoStop !== true,
                onChange: (event) => updateSetting('autoStopSec', event.target.value),
              }),
              h('span', null, t('autoStopUnit')),
            ),
            h(
              'label',
              { className: 'stp-row' },
              h('input', {
                type: 'checkbox',
                checked: state.settings.resend === true,
                onChange: (event) => updateSetting('resend', event.target.checked),
              }),
              h('span', null, t('resend')),
            ),
            state.shortcut ? h('div', { className: 'stp-hint' }, t('shortcut') + ': Shift + Esc') : null,
            state.note !== null ? h('div', { className: 'stp-note' }, state.note) : null,
            state.error !== null ? h('div', { className: 'stp-err' }, t('failed') + ': ' + state.error) : null,
          ),
        );
      }

      ctx.effect(() => {
        const offList = sessions.list.subscribe(publish);
        const offStatus = sessionStatus ? sessionStatus.subscribe(publish) : () => {};
        const offCurrent = subscribeCurrent(publish);
        const offLocale = ctx.locale.subscribe(() => {
          const current = store.getSnapshot();
          store.set({ ...current, tick: current.tick + 1 });
        });
        const ticker = setInterval(publish, 1000);
        publish();
        return () => {
          clearInterval(ticker);
          if (typeof offList === 'function') offList();
          if (typeof offStatus === 'function') offStatus();
          if (typeof offCurrent === 'function') offCurrent();
          if (typeof offLocale === 'function') offLocale();
        };
      }, 'stop-thinking: session status');

      /**
       * The overlay entry owns the shortcut too, mirroring ui-shortcuts: both are
       * installed when the overlay declaration is live and released together.
       */
      ctx.slots.inject('shell.overlay', () => {
        let disposeCommand = () => {};
        try {
          disposeCommand = ctx.shortcuts.register({
            id: 'stop-thinking.stop',
            label: () => t('title'),
            aliases: ['stop thinking', 'interrupt turn', '停止思考'],
            defaults: {
              'desktop:macos': { code: 'Escape', modifiers: ['shift'] },
              'desktop:windows': { code: 'Escape', modifiers: ['shift'] },
              'desktop:linux': { code: 'Escape', modifiers: ['shift'] },
              'web:macos': { code: 'Escape', modifiers: ['shift'] },
              'web:windows': { code: 'Escape', modifiers: ['shift'] },
              'web:linux': { code: 'Escape', modifiers: ['shift'] },
            },
            regions: ['page', 'editable', 'terminal'],
            modals: [],
            resolve: ({ modal }) => {
              if (modal !== null && modal !== undefined) return { status: 'pass' };
              return {
                status: 'handled',
                run: () => {
                  stop('shortcut');
                },
              };
            },
          });
          patch({ shortcut: true });
        } catch (error) {
          console.warn('[stop-thinking] shortcut not registered:', error);
        }
        const disposeSlot = ctx.slots.register(
          {
            name: 'shell.overlay',
            id: 'stop-thinking',
            order: 40,
            locale: NS,
          },
          Panel,
        );
        return () => {
          disposeCommand();
          disposeSlot();
        };
      });
    }

    function delay(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }

    function describe(error) {
      if (error === null || error === undefined) return 'unknown';
      if (typeof error === 'string') return error;
      const code = typeof error.code === 'string' ? error.code : undefined;
      const message = typeof error.message === 'string' ? error.message : String(error);
      return code === undefined ? message : code + ': ' + message;
    }

    const exports = { inject, apply };
    return exports;
  },
});

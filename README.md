# dsh-stop-thinking

Stop a running DeepSeek Harness turn whenever you want — instead of waiting for the model to finish thinking.

A small client-side DSH plugin. No host changes, no patched build, one file of browser code.

```
┌─────────────────────────────┐
│ 停止思考                 ✕  │
│ ● 当前对话 · 正在思考 · 42s │
│ [      立即停止      ]      │
│ 其他正在运行的对话          │
│   ● 对话B           12s [停]│
│ ☑ 超时自动掐断 [ 90 ] 秒    │
│ ☑ 停止后追问「直接回答」    │
│ 快捷键: Shift + Esc         │
└─────────────────────────────┘
```

## Why

A turn that runs long is either doing real work or stuck in a reasoning loop. From the outside you cannot tell the difference, and the built-in stop control is a small target you have to aim at. This plugin puts the control where your eyes already are — the right edge of the page — and adds two behaviours that make stopping cheap:

- **One click.** A pill on the right edge, red and pulsing only while the current session is actually thinking. `Shift + Esc` does the same from the keyboard.
- **Move it anywhere.** Drag the pill — or the open card's title bar — to any spot in the frame. The position is remembered.
- **Auto-cutoff.** If a single turn passes a threshold you set (default 90s, 10–600s), it stops itself.
- **Ask for a direct answer.** After stopping, it queues a short follow-up so the next turn answers instead of re-reasoning.

Nothing is sent to a server, and nothing is written outside the session you already have open.

## Install

Inside DSH, ask the agent (or use the plugin manager directly):

```
plugin_manager install_bundle
  target: github:jianglai520/dsh-stop-thinking
```

The manager runs `pnpm add`, records the dependency in your profile, inserts the bundle, and enables it. Then **refresh the page** — the client half loads with the app shell.

Other forms the same command accepts:

| Target | When |
|---|---|
| `github:jianglai520/dsh-stop-thinking` | From this repository (no npm account needed) |
| `dsh-stop-thinking` | From npm, once published |
| `C:\absolute\path\to\dsh-stop-thinking` | From a clone on disk; the profile links to it, so edits are live after a refresh |

To remove it:

```
plugin_manager remove_bundle target: dsh-stop-thinking
```

## Usage

The pill starts on the right edge, vertically centred, and is nearly invisible while the viewed conversation is idle. It becomes a red pulsing dot with that conversation's own elapsed seconds the moment its turn starts, or an amber dot with a count when only background conversations are thinking.

**Drag it to move it.** Press the pill and drag it anywhere inside the app frame; a press that moves less than a few pixels is still a click. When the card is open, its title bar is the drag handle (the ✕ button stays a click). The spot is saved in `localStorage` under `dsh.stop-thinking.position` and restored after a reload; it is clamped back inside the frame when the window shrinks or the card is opened near an edge.

Click it to open the panel:

| Control | Effect |
|---|---|
| **立即停止 / Stop now** | `session.cancel()` on the current session. Enabled only while a turn is running. |
| **超时自动掐断 / Auto-cut** | Stops the viewed conversation's turn on its own once it has run this many seconds. Off by default. |
| **停止后追问「直接回答」 / Ask for a direct answer** | After a successful stop, queues `直接回答，不要展开推理过程。` so the next turn is short. On by default. |

Both switches and the threshold persist in `localStorage` under `dsh.stop-thinking.settings`; the dragged position lives in `dsh.stop-thinking.position`.

### Which session does it stop?

The pill always speaks for **the conversation you are looking at** — the one the main view is showing. When it is running, the pill turns red and shows that conversation's own elapsed seconds; when it is idle, the pill shows a quiet dot (or, when other conversations are thinking in the background, an amber dot with their count).

Open the card to see the current conversation with its own clock, and every **other** conversation that is thinking right now, each with its own elapsed time and its own **Stop** button — so you can stop a background conversation deliberately instead of guessing.

### The shortcut

`Shift + Esc` is registered across desktop and web on macOS, Windows and Linux, in the page, editable and terminal regions. It yields to open modals. If it collides with a shortcut you already use, change it in DSH's own shortcut settings — this plugin registers a normal, user-editable command (`stop-thinking.stop`).

## How it works

The bundle is a hand-written `client.js` — no build step, no bundler, no dependencies. DSH snapshots each plugin's client entry and serves it to the browser, so what you read in the file is what runs.

```
apply(ctx)
├── ctx.locale.register('stop-thinking', { zh, en })
├── ctx.effect  → inject <style data-plugin-css="dsh-stop-thinking">
├── ctx.effect  → subscribe sessions.list + uiSession.sessionStatus + 1s tick
└── ctx.slots.inject('shell.overlay', () => {
      ctx.shortcuts.register({ id: 'stop-thinking.stop', … })
      ctx.slots.register({ name: 'shell.overlay', id: 'stop-thinking' }, Panel)
      return dispose
    })
```

The pieces it relies on:

- **`shell.overlay`** — a root-scoped list slot rendered inside the app frame with `pointer-events: none`. Children opt back in, so the plugin can position itself at the right edge without stealing clicks from the transcript.
- **`uiSession.adapter.current`** — the renderer-facing binding of the conversation the main view is showing; its `key` is that conversation's id and it is republished when the user switches conversations, so the pill follows the view. Falls back to `retainedBy.mainView` if the adapter is absent.
- **`uiSession.sessionStatus`** — a `Map<sessionId, { running, … }>`; the signal for whether something is thinking, per conversation. Since DSH `0.2.3-alpha` it is a separate sub-service injected by its dotted name (package `@deepseek-ai/dsh-client-ui-session-status`). `sessions.list` supplies titles and ordering, and both are plain external stores, so the panel re-renders through `useSyncExternalStore`.
- **`sessions.binding(id).session.cancel()`** — the same call the stop button makes, falling back to `ctx.remote.session.cancel({ sessionId })` when no retained binding exists. Every stop carries an explicit session id, so it never guesses.
- **`session.prompt([{ type: 'text', text }], 'queue')`** — the follow-up is queued, not steered, so it never races the abort.

Elapsed time is tracked per conversation in a `Map<sessionId, startedAt>`: each running conversation has its own clock, so the pill no longer shows one shared timer across all of them.

## Compatibility

Built against DSH `0.2.2-rc.1` on Windows, web platform, and updated for the `0.2.3-alpha`/`0.3.0` session-status split (verified on the running `0.3.0-rc.5`): the plugin injects `slots`, `sessions`, `uiSession`, `uiSession.sessionStatus`, `remote`, `remote.session`, `locale`, and `shortcuts`; in a profile missing any of them it stays inactive rather than throwing.

It touches no host-side API, so it does not care which model or provider the profile uses.

## Development

```bash
npm run check   # node --check on both halves
npm run smoke   # 50 headless assertions against a stub Client context
```

`scripts/smoke.mjs` loads `client.js` under a fake `window.__ModuleLoader__`, applies it to a stub `ctx`, renders both panel branches, and asserts that the stop path calls `cancel()` and then queues the follow-up, plus that each conversation keeps its own clock and that a background conversation's stop button cancels exactly that conversation. It also drives the pointer handlers directly: a small jitter is still a click, a drag moves the pill by the pointer delta and is clamped to the frame, the position is persisted and restored, the click after a drag does not open the card, and the ✕ button does not start a drag — no DSH install, no browser.

`index.js` is intentionally empty: a pure UI plugin still needs a host half to appear in the loader.

## Troubleshooting

| Symptom | Cause |
|---|---|
| No pill after install | Refresh the page; the client bundle is fetched with the shell. |
| Pill shows but never turns red | The session status service is missing — check the console for `[stop-thinking]`. |
| "操作失败" with a code | The stop was rejected; the exact `code: message` is shown in the panel. |
| Shortcut does nothing | Another binding owns `Shift + Esc`, or a modal is open. |

## 中文说明

一个纯客户端的 DSH 插件：随时随地掐断正在思考的这一轮。

- **一键中断** —— 页面右侧的胶囊，跟着你正在看的那个对话走：它在思考时变红并显示它自己的秒数，别的对话在后台思考时则显示琥珀色计数；`Shift + Esc` 同效。
- **可以拖动** —— 按住胶囊（或展开卡片的标题栏）拖到页面任意位置，位置会记住；窗口变小时自动收回框内，✕ 按钮仍然只是关闭。
- **超时自动掐断** —— 当前对话的单轮超过设定秒数（默认 90s，可调 10–600s）自动 `cancel()`。
- **停止后追问** —— 中断成功后排队发送一句「直接回答，不要展开推理过程。」。
- **多对话可控** —— 展开卡片会列出所有正在思考的对话，每个都有自己的计时和独立的「停」按钮，后台对话也能精准掐断。

安装：

```
plugin_manager install_bundle target: github:jianglai520/dsh-stop-thinking
```

装完刷新页面即可。插件只用官方客户端 API（`shell.overlay` 槽位 + `session.cancel()` + `session.prompt(..., 'queue')`），不改宿主、不依赖构建，`client.js` 就是最终运行的那份代码。

## License

MIT © 2026 jianglai520

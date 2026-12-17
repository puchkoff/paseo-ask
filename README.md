<p align="center"><img src="assets/icon.png" width="96" alt="Ask logo"></p>

# Ask — a Paseo plugin

![Ask: Paseo plugin screen (illustration)](docs/hero.svg)

A floating window for quick questions, answered by Claude on the daemon.

Click "Ask" in the workspace header or in an agent's composer, or type `/btw <question>` in a composer to send the question to Ask instead of the agent. Follow-ups stay in the same thread, and "History" keeps your last 100 conversations.

Select text anywhere in Paseo to ask about it. Round icon buttons (hover for the name): "Ask" (?), "Ask in side panel" (◧, in an agent's chat: opens Ask in the right-hand panel whatever the setting), "Quote" (❝, in an agent's chat: opens a small box for your note; Go or Enter sends the quoted text and the note to the agent, Insert only puts them into its message box; a 💬 marker then stays to the right of the quoted text: click it to jump to the quote in the chat; the sent quote gets a ⤴ that jumps back; right-click either to remove them), "Tell me more" (⋯, in an agent's chat: sends the quoted text with "Tell me more" to that agent; elsewhere it asks in the Ask window), and in an agent's chat also "Ask in new chat" (⑂), which starts a new agent with this chat's history.

Ask opens as a floating window or as a tab in the right-hand panel (Settings → Plugins → paseo-ask → ⋯ → Ask). On desktop you can move and resize the window, paste images and attach files.

![Ask open over the main window, with a tool call](assets/screenshot-overlay.png)

![The Ask buttons, outlined: workspace header and agent composer](assets/screenshot-buttons.png)

![The Ask, Quote and Ask in new chat buttons on a text selection, outlined](assets/screenshot-selection.png)

**Runs with full access.** Each thread runs `claude -p --permission-mode bypassPermissions` in your home directory on the daemon, with your Claude Code settings, skills and MCP servers. It can read and change files and run commands without asking. Quoted text can carry instructions, for example from a web page an agent read, and Claude may follow them. Your questions and everything Claude reads go to Anthropic through your Claude Code login.

## Install

Requires Paseo 0.13.0 or later, and the `claude` CLI installed and logged in on the daemon machine.

```bash
paseo plugin install https://github.com/puchkoff/paseo-ask
```

Or from a local clone: `paseo plugin install ./paseo-ask`. Check with `paseo plugin ls`.

## Develop

```bash
npm install
npm run typecheck
npm test
```

The in-app description shown by Paseo lives in [OVERVIEW.md](OVERVIEW.md).

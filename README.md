<p align="center"><img src="assets/icon.png" width="96" alt="Ask logo"></p>

# Ask — a Paseo plugin

Ask a quick side question without interrupting your agent. Ask opens a small window over Paseo, and Claude answers there. The agent you're working with never sees the question.

![The Ask window over an agent's chat, showing a question, a Bash call and the answer](assets/screenshot-overlay.png)

> [!WARNING]
> **Ask runs Claude with full access.** Each conversation runs `claude -p --permission-mode bypassPermissions` in the home directory of the daemon's user, with your Claude Code settings, skills and MCP servers. It can read and change files and run commands without asking first. Text you quote can carry instructions, for example from a web page an agent read, and Claude may follow them.

## Open it

- **Ask** in the workspace header or above an agent's composer.
- `/btw <question>` in an agent's composer. The question goes to Ask instead of the agent.
- Select text anywhere in Paseo (desktop and web), then pick a button.

![The Ask buttons, outlined: in the workspace header and above the composer](assets/screenshot-buttons.png)

## Selection buttons

Hover a button to see its name.

| Button | What it does | Where |
| --- | --- | --- |
| `?` Ask | Opens Ask on a new conversation with the text quoted | Anywhere |
| `❝` Quote | Opens a box for your note. **Go** or Enter sends the quote and note to the agent; **Insert** puts them in its message box | Agent chat |
| `⋯` Tell me more | Sends the quote with "Tell me more" to the agent. Outside a chat, Ask answers | Anywhere |
| `⑂` Ask in new chat | Starts a new agent with this chat's history and your question | Agent chat |
| `◧` Ask in side panel | Opens Ask in the right-hand panel | Agent chat |

After you quote something, a 💬 marker stays beside the source text and jumps to the quote in the chat. The sent quote gets a ⤴ marker that jumps back. Right-click either one to remove both.

![The five buttons under a text selection, outlined, with the Quote label shown](assets/screenshot-selection.png)

## In the window

- See Claude's tool calls as they happen, stop the answer, or send another message while it works.
- Ask follow-ups in the same conversation. **History** reopens one of the last 100, and **New** starts another (desktop and web).
- Paste images or attach files up to 20 MB each (desktop and web).
- Move and resize the window, and change the text size with **A−** and **A+**. On phones Ask fills the screen.

To use a tab in the right-hand panel instead of the window, open **Settings → Plugins → Ask → ⋯ → Ask**. The choice is saved per device.

## Model and context

Opened from a Claude agent, Ask uses that agent's model and effort. It also reads the agent's recent messages with each question, without tool calls or their output. Everywhere else it uses your Claude Code default model.

## Your data

- Questions, attached files and whatever Claude reads go to Anthropic through your Claude Code login.
- On desktop and web, conversations are kept in the app's local storage.
- Attached files are copied to a private temporary folder on the daemon machine and stay there until the system cleans it.

## Install

You need Paseo 0.13.0 or later, and the [`claude` CLI](https://docs.claude.com/en/docs/claude-code) installed and logged in on the daemon machine.

```bash
paseo plugin install https://github.com/puchkoff/paseo-ask
```

Check that it runs with `paseo plugin ls`.

## Develop

```bash
npm install
npm run typecheck
npm test
```

Install your clone with `paseo plugin install /absolute/path/to/paseo-ask`, and run `paseo plugin reload paseo-ask` after each change. The listing text shown inside Paseo is in [OVERVIEW.md](OVERVIEW.md).

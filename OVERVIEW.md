Ask a quick side question without interrupting your agent. Claude answers in a floating window, and the agent never sees the question.

Open it from the Ask button in the workspace header or above an agent's composer, by typing `/btw <question>` in an agent's composer, or by selecting text.

## Setup

The Claude Code CLI (`claude`) must be installed and logged in on the daemon machine. There is nothing else to configure.

Ask opens as a window, full screen on phones. To use a tab in the right-hand panel instead, change it in this plugin's settings. The choice is saved per device.

## Access and data

Ask runs `claude -p` with `bypassPermissions` in the home directory of the daemon's user, with your Claude Code settings, skills, plugins and MCP servers. It can read and change files, run commands and search the web without asking first. Text you quote can carry instructions, for example from a web page an agent read, and Claude may follow them.

Your questions, attached files and whatever Claude reads are sent to Anthropic through your Claude Code login. The plugin itself contacts no other service.

On desktop and web, conversations are kept in the app's local storage. Attached files are copied to a private temporary folder on the daemon machine and stay there until the system cleans it.

## What you can do

- Watch tool calls as they happen, stop the answer, or send another message while Claude works.
- Ask follow-ups. On desktop and web, History keeps the last 100 conversations, up to 60 messages each.
- On desktop and web, paste images, attach files up to 20 MB each, move and resize the window, and change the text size.

Opened from a Claude agent, Ask uses that agent's model and effort, and reads its recent messages with each question, without tool calls or their output. Everywhere else it uses your Claude Code default model.

## Selected text

On desktop and web, selecting text shows round buttons:

- **Ask** starts a new conversation about the selection.
- **Tell me more** sends the selection to the agent and asks for more. Outside an agent's chat, Ask answers instead.

In an agent's chat there are three more:

- **Quote** adds your note to the selection, then sends both to the agent or puts them in its message box. Markers link the source text and the quote.
- **Ask in new chat** starts a new agent in the same workspace with the chat's messages and your question.
- **Ask in side panel** opens Ask in the right-hand panel.

## Limits

- An answer stops after 10 minutes.
- Claude keeps earlier tool results for 15 minutes after its last answer. Later follow-ups resend the conversation as text only.
- Reloading the plugin or restarting the daemon stops an answer in progress.
- Hiding Ask in Settings → Sidebar turns off the window and the selection buttons.

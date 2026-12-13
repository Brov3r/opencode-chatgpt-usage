# 💬 ChatGPT Usage for OpenCode

[![Build](https://img.shields.io/github/actions/workflow/status/Brov3r/opencode-chatgpt-usage/release.yml?branch=main&label=build)](https://github.com/Brov3r/opencode-chatgpt-usage/actions/workflows/release.yml)
[![GitHub Release](https://img.shields.io/github/v/release/Brov3r/opencode-chatgpt-usage?label=release)](https://github.com/Brov3r/opencode-chatgpt-usage/releases/latest)
[![npm](https://img.shields.io/npm/v/@brov3r/opencode-chatgpt-usage?label=npm)](https://www.npmjs.com/package/@brov3r/opencode-chatgpt-usage)
[![MIT License](https://img.shields.io/badge/license-MIT-15803d)](LICENSE)
[![OpenCode V2](https://img.shields.io/badge/OpenCode-V2-18181b)](https://opencode.ai/docs/)
[![Server and TUI plugin](https://img.shields.io/badge/plugin-Server%20%2B%20TUI-7c3aed)](https://opencode.ai/docs/build/plugins/)

See your ChatGPT plan, remaining Codex allowance, reset countdowns and available reset credits in the OpenCode V2 terminal sidebar. The panel shows the **5-hour and weekly** windows reported for your account.

This plugin is based on [opencode-codex-limits-plugin](https://github.com/yassirh/opencode-codex-limits-plugin) and [opencode-go-usage-limits](https://github.com/987poiuytrewq/opencode-go-usage-limits).

## 🎬 Demo

![ChatGPT Limits showing a Pro Lite weekly allowance, estimated runout and reset credits](assets/preview.png)

## 📦 Installation

You need OpenCode V2 and a compatible ChatGPT OAuth connection. Tested with OpenCode 2.5.1.

### 🚀 Install from npm

If you already use a local copy or another Codex limits plugin, remove its configuration entry first to avoid duplicate panels. Then run:

```sh
opencode plugin add @brov3r/opencode-chatgpt-usage@latest
```

OpenCode installs the [npm package](https://www.npmjs.com/package/@brov3r/opencode-chatgpt-usage) globally and keeps it up to date. To pin a release, replace `@latest` with `@0.1.0`.

If npm returns `404` for the package archive, install the same release directly from its GitHub tag instead:

```sh
opencode plugin add "github:Brov3r/opencode-chatgpt-usage#v0.1.0"
```

### ⚙️ Manual configuration

Instead of running the command, add the package to the existing `plugins` array in `~/.config/opencode/opencode.json`. This single entry loads both the server and terminal components.

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["@brov3r/opencode-chatgpt-usage@latest"]
}
```

For a local installation, clone this repository to `~/.config/opencode/opencode-chatgpt-usage` and use `"./opencode-chatgpt-usage"` in place of the npm package name.

### 🔑 Connect ChatGPT

1. In `/connect`, select **OpenAI** and activate **Codex browser (legacy)** or **Codex device code (legacy)**.
2. Select an `openai/` model and open a session with the sidebar visible.

**Connection requirements:** the plugin needs an OAuth connection with a ChatGPT account ID. The newer **Sign in with ChatGPT** token-sharing flow and API keys do not provide the required access. Never put tokens or cookies in the plugin configuration.

## 📊 Reading the panel

- **Used** shows the percentage spent. **Target** shows how much time has elapsed in the window. Their difference is shown in percentage points (`pp`).
- Green means usage is on or below target. Yellow means up to 5 pp over target. Red means more than 5 pp over target or a limit has been reached.
- **Limit in** estimates when you will run out if the current average rate continues. **Budget** shows the hourly or daily rate that would make the remaining allowance last until the reset.
- Click the heading to show only the lowest remaining percentage. Click **Available resets** to expand or collapse credit details. The plugin never redeems credits.

The panel refreshes every 90 seconds and after successful OpenAI requests. A yellow warning identifies stale data after a failed refresh or two missed intervals. Use **Refresh Codex limits** or **Show Codex reset details** in the command palette to check manually.

The server uses the active OpenCode connection to read ChatGPT's undocumented `/backend-api/wham/usage` and `/backend-api/wham/rate-limit-reset-credits` endpoints. Their availability and response formats may change. The terminal receives usage information, not OAuth tokens.

## 🛠️ Development

Run `npm test` with Node.js 22 or later. The tests use local fixtures and require no account.

## 📄 License

Distributed under the [MIT License](LICENSE).

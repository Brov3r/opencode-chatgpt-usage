import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { For, Show, createMemo, createSignal } from "solid-js";
import { parseConfig, progressColor } from "./config.js";
import { Limits } from "./rpc.js";
import { formatExpiry } from "./resets.js";
import { formatReset } from "./usage.js";
import { meter } from "./meter.js";
import { addInsights, panelFrame, staleAge } from "./limit-panel.mjs";
const REFRESH_MS = 90_000;
export default Plugin.define({
  id: "codex-limits.tui",
  setup(ctx) {
    const config = parseConfig(ctx.options);
    const rpc = ctx.client.rpc(Limits);
    const collapsed = createSignal(false);
    const opened = createSignal(null);
    const [limits, updateLimits] = ctx.storage.memory("limits", {
      initial: {
        status: "loading",
        now: Date.now(),
        bankedExpanded: true
      }
    });
    const stale = () => staleAge(limits.checkedAt, limits.now, REFRESH_MS, limits.status === "stale");
    let running = false;
    let rerun = false;
    let disposed = false;
    function toggleBankedResets() {
      updateLimits(draft => {
        draft.bankedExpanded = draft.bankedExpanded === false;
      });
    }
    async function refresh(force = false) {
      if (running) {
        if (force) rerun = true;
        return;
      }
      running = true;
      try {
        const result = await rpc.read({
          refresh: force
        }, {
          location: ctx.location ?? ctx.data.location.default(),
          signal: AbortSignal.timeout(10_000)
        });
        if (!disposed) {
          const next = result;
          updateLimits(draft => {
            draft.status = next.status;
            draft.plan = next.plan;
            draft.fiveHour = next.fiveHour;
            draft.weekly = next.weekly;
            draft.bankedResets = next.bankedResets;
            draft.checkedAt = next.checkedAt;
            draft.message = next.message;
            draft.config = next.config;
            draft.now = Date.now();
          });
        }
      } catch {
        if (!disposed) updateLimits(draft => {
          draft.status = draft.fiveHour || draft.weekly ? "stale" : "unavailable";
          draft.now = Date.now();
          draft.message = "OpenCode service unavailable";
        });
      } finally {
        running = false;
        if (rerun && !disposed) {
          rerun = false;
          void refresh(true);
        }
      }
    }
    function row() {
      const box = _$createElement("box");
      _$setProp(box, "width", "100%");
      _$setProp(box, "flexDirection", "row");
      _$setProp(box, "justifyContent", "space-between");
      return box;
    }
    function WindowLine(props) {
      const [width, setWidth] = createSignal(28);
      const box = _$createElement("box");
      _$setProp(box, "width", "100%");
      _$setProp(box, "flexDirection", "column");
      _$setProp(box, "onSizeChange", () => {
        const columns = Math.floor(box.getLayout().width);
        if (columns > 0) setWidth(columns);
      });
      const heading = row();
      const label = _$createElement("text");
      const countdown = _$createElement("text");
      _$insertNode(box, heading);
      _$insertNode(heading, label);
      _$insertNode(heading, countdown);
      const reset = createMemo(() => formatReset(props.value?.resetsAt, limits.now, true));
      _$setProp(label, "selectable", false);
      _$setProp(countdown, "selectable", false);
      _$insert(countdown, reset);
      _$effect(() => {
        _$setProp(box, "visible", !!props.value);
        _$setProp(label, "fg", ctx.theme.text.base);
        _$setProp(countdown, "fg", ctx.theme.text.muted);
      });
      const line = _$createElement("text");
      _$insertNode(box, line);
      _$setProp(line, "wrapMode", "none");
      _$setProp(line, "width", "100%");
      const view = createMemo(() => meter(props.value, props.hours, limits.now, width()));
      const color = () => {
        const tone = view().tone;
        return tone ? ctx.theme.text.feedback[tone].base
          : progressColor(props.value?.remainingPercent ?? 100, limits.config ?? config);
      };
      const span = (content, fg) => {
        const part = _$createElement("span");
        _$insertNode(line, part);
        _$insert(part, content);
        _$effect(() => _$setProp(part, "style", { fg: fg() }));
      };
      span(() => view().filled, color);
      span(() => view().empty, () => ctx.theme.text.muted);
      const target = _$createElement("text");
      _$insertNode(box, target);
      _$setProp(target, "wrapMode", "none");
      _$setProp(target, "width", "100%");
      _$insert(target, () => view().target);
      _$effect(() => {
        _$setProp(target, "visible", !!view().target);
        _$setProp(target, "fg", ctx.theme.text.muted);
      });
      const marker = addInsights(ctx, box, view, props.label, opened);
      _$insert(label, () => {
        const remaining = props.value?.remainingPercent;
        const name = marker() + props.label;
        if (remaining === undefined) return name;
        const title = `${name} · ${Math.round(remaining)}% left`;
        return title.length + reset().length < width() ? title : name;
      });
      return box;
    }
    function Sidebar(props) {
      if (ctx.data.session.get(props.sessionID)?.model?.providerID !== "openai") return null;
      return (() => {
        const { box, body: _el$9 } = panelFrame(ctx, collapsed,
          compact => compact ? `ChatGPT ${limits.plan ?? ""}`.trim()
            : limits.plan ? `ChatGPT Limits - ${limits.plan}` : "ChatGPT Limits",
          () => [limits.fiveHour?.remainingPercent, limits.weekly?.remainingPercent], stale);
        _$insert(_el$9, _$createComponent(WindowLine, {
          label: "5-hour",
          hours: 5,
          get value() {
            return limits.fiveHour;
          }
        }), null);
        _$insert(_el$9, _$createComponent(WindowLine, {
          label: "Weekly",
          hours: 168,
          get value() {
            return limits.weekly;
          }
        }), null);
        _$insert(_el$9, _$createComponent(Show, {
          get when() {
            return limits.bankedResets;
          },
          children: resets => (() => {
            var _el$12 = _$createElement("box"),
              _el$13 = _$createElement("box"),
              _el$14 = _$createElement("text"),
              _el$15 = _$createTextNode(` Available resets (`),
              _el$16 = _$createTextNode(`)`),
              _el$17 = _$createElement("box");
            _$insertNode(_el$12, _el$13);
            _$insertNode(_el$12, _el$17);
            _$setProp(_el$12, "flexDirection", "column");
            _$insertNode(_el$13, _el$14);
            _$setProp(_el$13, "onMouseUp", event => {
              if (event.button !== 0) return;
              event.stopPropagation();
              toggleBankedResets();
            });
            _$insertNode(_el$14, _el$15);
            _$insertNode(_el$14, _el$16);
            _$setProp(_el$14, "selectable", false);
            _$insert(_el$14, () => limits.bankedExpanded !== false ? "▾" : "▸", _el$15);
            _$insert(_el$14, () => resets().availableCount ?? "Unknown", _el$16);
            _$setProp(_el$17, "flexDirection", "column");
            _$setProp(_el$17, "paddingLeft", 2);
            _$insert(_el$17, _$createComponent(For, {
              get each() {
                return resets().credits;
              },
              children: credit => (() => {
                var _el$22 = _$createElement("box"),
                  _el$25 = _$createElement("text");
                _$insertNode(_el$22, _el$25);
                _$setProp(_el$22, "flexDirection", "column");
                _$insert(_el$22, _$createComponent(Show, {
                  get when() {
                    return credit.title;
                  },
                  get children() {
                    var _el$23 = _$createElement("text"),
                      _el$24 = _$createTextNode(`• `);
                    _$insertNode(_el$23, _el$24);
                    _$insert(_el$23, () => credit.title, null);
                    _$effect(_$p => _$setProp(_el$23, "fg", ctx.theme.text.base, _$p));
                    return _el$23;
                  }
                }), _el$25);
                _$insert(_el$25, () => credit.title ? "  " : "• ", null);
                _$insert(_el$25, () => formatExpiry(credit.expiresAt), null);
                _$effect(_$p => _$setProp(_el$25, "fg", ctx.theme.text.muted, _$p));
                return _el$22;
              })()
            }), null);
            _$insert(_el$17, _$createComponent(Show, {
              get when() {
                return resets().availableCount === 0;
              },
              get children() {
                var _el$18 = _$createElement("text");
                _$insertNode(_el$18, _$createTextNode(`No available resets`));
                _$effect(_$p => _$setProp(_el$18, "fg", ctx.theme.text.muted, _$p));
                return _el$18;
              }
            }), null);
            _$insert(_el$17, _$createComponent(Show, {
              get when() {
                return resets().detailsStatus === "unavailable";
              },
              get children() {
                var _el$20 = _$createElement("text");
                _$insertNode(_el$20, _$createTextNode(`Reset details unavailable`));
                _$effect(_$p => _$setProp(_el$20, "fg", ctx.theme.text.muted, _$p));
                return _el$20;
              }
            }), null);
            _$effect(_p$ => {
              var _v$8 = ctx.theme.text.base,
                _v$9 = limits.bankedExpanded !== false;
              _v$8 !== _p$.e && (_p$.e = _$setProp(_el$14, "fg", _v$8, _p$.e));
              _v$9 !== _p$.t && (_p$.t = _$setProp(_el$17, "visible", _v$9, _p$.t));
              return _p$;
            }, {
              e: undefined,
              t: undefined
            });
            return _el$12;
          })()
        }), null);
        _$insert(_el$9, _$createComponent(Show, {
          get when() {
            return !limits.fiveHour && !limits.weekly;
          },
          get children() {
            var _el$11 = _$createElement("text");
            _$insert(_el$11, () => limits.message ?? "Loading…");
            _$effect(_$p => _$setProp(_el$11, "fg", ctx.theme.text.muted, _$p));
            return _el$11;
          }
        }), null);
        return box;
      })();
    }
    const removeSlot = ctx.ui.slot({
      append: "sidebar.content",
      render: ({
        sessionID
      }) => _$createComponent(Sidebar, {
        sessionID: sessionID
      })
    });
    const removeCommand = ctx.ui.slot({
      append: "app",
      render: () => {
        ctx.keymap.layer(() => ({
          mode: "global",
          commands: [{
            id: "codex-limits.refresh",
            title: "Refresh Codex limits",
            group: "Codex",
            palette: true,
            run: () => refresh(true)
          }, {
            id: "codex-limits.toggle-banked-resets",
            title: "Toggle Codex available resets",
            group: "Codex",
            palette: true,
            run: toggleBankedResets
          }, {
            id: "codex-limits.reset-details",
            title: "Show Codex reset details",
            group: "Codex",
            palette: true,
            run: async () => {
              await refresh(true);
              const resets = limits.bankedResets;
              const lines = [`Available resets: ${resets?.availableCount ?? "Unknown"}`];
              if (stale()) lines.push(`Last successful snapshot: ${stale()} old.`);
              if (!resets || resets.detailsStatus === "unavailable") lines.push("Reset details unavailable or incomplete.");
              for (const [index, credit] of (resets?.credits ?? []).entries()) {
                if (credit.title) {
                  lines.push(`${index + 1}. ${credit.title}`);
                  lines.push(`   ${formatExpiry(credit.expiresAt, true)}`);
                } else {
                  lines.push(`${index + 1}. ${formatExpiry(credit.expiresAt, true)}`);
                }
                if (credit.expiresAt !== undefined) {
                  lines.push(`   ${credit.expiresAt * 1000 <= limits.now ? "Expired" : `Expires in ${formatReset(credit.expiresAt, limits.now, true)}`}`);
                }
              }
              await ctx.ui.dialog.alert({
                title: "Codex available resets",
                message: lines.join("\n")
              });
            }
          }]
        }));
        return null;
      }
    });
    const stopExecution = ctx.data.on("session.execution.succeeded", event => {
      if (ctx.data.session.get(event.data.sessionID)?.model?.providerID !== "openai") return;
      void refresh(true);
    });
    const stopSwitch = ctx.data.on("credential.switched", event => {
      if (event.data.integrationID !== "openai") return;
      updateLimits(draft => {
        draft.status = "loading";
        draft.checkedAt = undefined;
        draft.plan = undefined;
        draft.fiveHour = undefined;
        draft.weekly = undefined;
        draft.bankedResets = undefined;
        draft.message = undefined;
      });
      void refresh(true);
    });
    // This is intentionally independent of the active route: some TUI routes
    // do not report themselves as session routes while the sidebar is visible.
    const poll = setInterval(() => void refresh(true), REFRESH_MS);
    const clock = setInterval(() => updateLimits(draft => {
      draft.now = Date.now();
    }), 60_000);
    // Fetch at startup instead of waiting for a session-slot render effect.
    // This keeps the status available when the sidebar mounts after setup.
    void refresh();
    return () => {
      disposed = true;
      clearInterval(poll);
      clearInterval(clock);
      stopSwitch();
      stopExecution();
      removeSlot();
      removeCommand();
    };
  }
});

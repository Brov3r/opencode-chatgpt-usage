import { TextAttributes } from "@opentui/core";
import { createElement, effect, insert, insertNode, setProp } from "@opentui/solid";

export function child(parent, type, props = {}) {
    const node = createElement(type);
    for (const [key, value] of Object.entries(props)) setProp(node, key, value);
    insertNode(parent, node);
    return node;
}

export function staleAge(checkedAt, now, interval, failed) {
    if (!Number.isFinite(checkedAt)) return "";
    const age = Math.max(0, now - checkedAt);
    if (!failed && age < 2 * interval) return "";
    const minutes = Math.floor(age / 60000);
    if (!minutes) return "<1m";
    if (minutes < 60) return `${minutes}m`;
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function panelFrame(ctx, [collapsed, setCollapsed], title, remaining, stale) {
    const box = createElement("box");
    setProp(box, "width", "100%");
    setProp(box, "flexDirection", "column");
    const header = child(box, "box", {
        width: "100%", flexDirection: "row", justifyContent: "space-between", gap: 1,
        onMouseUp(event) {
            if (event.button !== 0) return;
            event.stopPropagation();
            setCollapsed(value => !value);
        },
    });
    const name = child(header, "text", {
        attributes: TextAttributes.BOLD, selectable: false, flexShrink: 1, wrapMode: "none",
    });
    const summary = child(header, "text", { selectable: false, flexShrink: 0 });
    const body = child(box, "box", { flexDirection: "column", width: "100%" });
    const warning = child(body, "text");
    insert(warning, () => stale() ? `⚠ Stale data · ${stale()} old` : "");
    insert(name, () => `${collapsed() ? "▸" : "▾"} ${title(collapsed())}`);
    insert(summary, () => {
        if (!collapsed()) return "";
        const lowest = Math.min(...remaining().filter(Number.isFinite));
        return Number.isFinite(lowest) ? `${stale() ? "⚠ " : ""}${Math.round(lowest)}% left` : "—";
    });
    effect(() => {
        setProp(name, "fg", ctx.theme.text.base);
        const yellow = ctx.theme.text.feedback.warning.base;
        setProp(summary, "fg", stale() ? yellow : ctx.theme.text.muted);
        setProp(summary, "visible", collapsed());
        setProp(warning, "fg", yellow);
        setProp(warning, "visible", !!stale());
        setProp(body, "visible", !collapsed());
    });
    return { box, body };
}

export function addInsights(ctx, section, view, id, [opened, setOpened]) {
    const expanded = () => opened() === id;
    const details = child(section, "box", { flexDirection: "column", width: "100%" });
    const comparison = child(details, "text");
    const recovery = child(details, "text");
    const budget = child(details, "text");
    setProp(section, "onMouseUp", event => {
        if (event.button !== 0 || !view()?.comparison) return;
        event.stopPropagation();
        setOpened(current => current === id ? null : id);
    });
    insert(comparison, () => view()?.comparison ?? "");
    insert(recovery, () => view()?.recovery ?? "");
    insert(budget, () => view()?.budget ?? "");
    effect(() => {
        const data = view();
        const text = ctx.theme.text;
        setProp(details, "visible", expanded() && !!data?.comparison);
        setProp(comparison, "fg", data?.tone ? text.feedback[data.tone].base : text.muted);
        setProp(recovery, "visible", !!data?.recovery);
        setProp(recovery, "fg", text.muted);
        setProp(budget, "visible", !!data?.budget);
        setProp(budget, "fg", text.muted);
    });
    return () => !view()?.comparison ? "" : expanded() ? "▾ " : "▸ ";
}

import assert from "node:assert/strict";
import test from "node:test";
import { meter } from "../src/meter.js";
import { parseResetCredits } from "../src/resets.js";
import { parseUsage } from "../src/usage.js";

test("weekly recovery uses the actual time elapsed rather than the rounded target", () => {
    const start = Date.UTC(2026, 0, 1);
    const window = { remainingPercent: 50, resetsAt: start / 1000 + 7 * 86400 };
    const now = start + (48 * 60 + 15) * 60000;
    const view = meter(window, 168, now, 37);
    assert.equal(view.recovery, "On target if idle: 1d 11h 45m");
    assert.equal(meter({ remainingPercent: 0, resetsAt: window.resetsAt }, 168, now, 37).recovery, "");
    assert.equal(meter({ remainingPercent: 50 }, 168, now, 37).recovery, "");
});

test("a weekly-only response reports remaining quota and uses seconds for the reset", () => {
    const now = Date.UTC(2026, 0, 1);
    const snapshot = parseUsage({
        plan_type: "prolite",
        rate_limit: {
            primary_window: {
                used_percent: 50,
                limit_window_seconds: 604800,
                reset_at: now / 1000 + 5 * 86400,
            },
        },
    }, now);
    assert.equal(snapshot.plan, "Pro Lite");
    assert.equal(snapshot.fiveHour, undefined);
    assert.equal(snapshot.weekly.remainingPercent, 50);
    const view = meter(snapshot.weekly, 168, now, 37);
    assert.match(view.target, /29%/);
    assert.equal(view.budget, "Budget 10.0%/day · 0.4%/h");
    assert.match(view.comparison, /Limit in ~2d 0h/);
});

test("usage remains visible without inventing a forecast when reset time is missing", () => {
    const view = meter({ remainingPercent: 70 }, 5, Date.UTC(2026, 0, 1), 37);
    assert.match(view.filled, /30%/);
    assert.equal(view.target, "");
    assert.equal(view.budget, "");
    assert.equal(view.comparison, "");
});

test("only available, unexpired reset credits are shown, soonest first", () => {
    const now = Date.UTC(2026, 0, 1);
    const result = parseResetCredits({
        credits: [
            { status: "available", title: "Later", expires_at: "2026-03-01T00:00:00Z" },
            { status: "redeemed", title: "Used" },
            { status: "available", title: "Expired", expires_at: now / 1000 },
            { status: "available", title: "Soon", expires_at: now / 1000 + 60 },
        ],
    }, now);
    assert.deepEqual(result.credits.map(credit => credit.title), ["Soon", "Later"]);
    assert.equal(result.availableCount, 2);
});

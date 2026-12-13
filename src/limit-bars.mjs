const HOUR = 3600000;

export function countdown(ms) {
    if (ms <= 0) return "now";
    if (ms < 60000) return "<1m";
    const minutes = Math.ceil(ms / 60000);
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor(minutes / 60) % 24;
    if (!days && !hours) return `${minutes}m`;
    return `${days ? `${days}d ` : ""}${hours}h ${String(minutes % 60).padStart(2, "0")}m`;
}

function budget(remaining, timeLeft) {
    const rate = period => {
        const percent = remaining * period / timeLeft;
        return percent < 0.1 ? "<0.1%" : `${percent.toFixed(1)}%`;
    };
    if (timeLeft < 60000) return "";
    if (timeLeft < HOUR) return `Budget ${rate(60000)}/min`;
    const daily = timeLeft >= 24 * HOUR ? `${rate(24 * HOUR)}/day · ` : "";
    return `Budget ${daily}${rate(HOUR)}/h`;
}

// Both panels use the same scale. Window timestamps are in milliseconds.
export function formatBars(used, start, reset, now, width, limited = false) {
    const prefix = (label, percent) => `${label.padEnd(6)} ${String(Math.round(percent)).padStart(3)}% `;
    const actual = prefix("Used", used);
    const size = Math.max(0, width - actual.length);
    const filled = Math.round(size * used / 100);
    const reached = limited || used >= 100;
    const result = {
        filled: actual + "━".repeat(filled),
        empty: "─".repeat(size - filled),
        target: "",
        tone: reached ? "error" : undefined,
        comparison: reached ? "Limit reached" : "",
        recovery: "",
        budget: "",
    };
    if (!Number.isFinite(start) || !Number.isFinite(reset) || reset <= start || now < start || now >= reset) {
        return result;
    }

    const elapsed = now - start;
    const expected = 100 * elapsed / (reset - start);
    const mark = Math.round(size * expected / 100);
    result.target = prefix("Target", expected) + "─".repeat(mark) + "·".repeat(size - mark);
    if (reached) return result;

    // Compare the displayed percentages so the delta matches the two labels.
    const delta = Math.round(used) - Math.round(expected);
    result.tone = delta > 5 ? "error" : delta > 0 ? "warning" : "success";
    result.comparison = delta === 0 ? "On target"
        : delta > 0 ? `↑ ${delta} pp over target` : `↓ ${-delta} pp under target`;
    const timeLeft = reset - now;
    result.budget = budget(100 - used, timeLeft);
    if (delta > 0) {
        // With no further usage, the target catches up at the used fraction of the window.
        const wait = (reset - start) * used / 100 - elapsed;
        result.recovery = `On target if idle: ${countdown(wait)}`;
    }
    if (used > 0 && elapsed > 0) {
        const untilLimit = elapsed * (100 - used) / used;
        if (untilLimit < timeLeft && delta > 0) {
            const duration = untilLimit >= 24 * HOUR
                ? `${Math.floor(untilLimit / (24 * HOUR))}d ${Math.floor(untilLimit / HOUR) % 24}h`
                : countdown(untilLimit);
            result.comparison = `↑ ${delta} pp · Limit in ~${duration}`;
        }
    }
    return result;
}

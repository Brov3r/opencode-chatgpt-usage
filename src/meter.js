import { formatBars } from "./limit-bars.mjs";

export function meter(value, hours, now, width) {
    const used = 100 - (value?.remainingPercent ?? 100);
    const reset = value?.resetsAt * 1000;
    return formatBars(used, reset - hours * 3600000, reset, now, width);
}

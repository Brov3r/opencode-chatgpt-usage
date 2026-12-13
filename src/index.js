import { Plugin } from "@opencode/plugin";
import { Limits } from "./rpc.js";
import { parseConfig } from "./config.js";
import { parseUsage } from "./usage.js";
import { parseResetCredits } from "./resets.js";
const USAGE_URL = "https://chatgpt.com/backend-api/wham/usage";
const RESETS_URL = "https://chatgpt.com/backend-api/wham/rate-limit-reset-credits";
const CACHE_MS = 90_000;
export default Plugin.define({
    id: "codex-limits.server",
    async setup(ctx) {
        let cache;
        let accountKey;
        let lastAttempt = 0;
        let pending;
        const handlers = {
            read: async (input, { signal }) => {
                const connection = await ctx.integration.connection.active("openai");
                if (!connection || connection.type !== "credential") {
                    cache = undefined;
                    accountKey = undefined;
                    return { status: "unavailable", message: "Connect OpenAI with ChatGPT OAuth in /connect" };
                }
                // Resolve through OpenCode so its OAuth refresh flow owns token updates.
                const credential = await ctx.integration.connection.resolve(connection).catch(() => undefined);
                if (credential?.type !== "oauth") {
                    cache = undefined;
                    accountKey = undefined;
                    return { status: "unavailable", message: "OpenAI ChatGPT OAuth is unavailable; reconnect in /connect" };
                }
                const accountID = credential.metadata?.accountID;
                if (typeof accountID !== "string" || !accountID || !credential.access) {
                    cache = undefined;
                    accountKey = undefined;
                    return { status: "unavailable", message: "OpenAI account ID is unavailable; reconnect in /connect" };
                }
                const key = `${connection.id}:${accountID}`;
                if (key !== accountKey) {
                    cache = undefined;
                    pending = undefined;
                    lastAttempt = 0;
                    accountKey = key;
                }
                const now = Date.now();
                const throttled = now - lastAttempt < 15_000;
                // A repeated refresh after a successful fetch can reuse the fresh snapshot.
                if (cache && cache.checkedAt >= lastAttempt && now - cache.checkedAt < CACHE_MS
                    && (!input.refresh || throttled)) {
                    return { status: "ready", ...cache };
                }
                if (pending) {
                    try {
                        return { status: "ready", ...await pending };
                    }
                    catch {
                        return cache
                            ? { status: "stale", ...cache, message: "Could not refresh Codex limits" }
                            : { status: "unavailable", message: "Could not fetch Codex limits" };
                    }
                }
                // Avoid hammering the usage endpoint on repeated failures or manual refreshes.
                if (throttled) {
                    return cache
                        ? { status: "stale", ...cache, message: "Waiting to retry Codex limits" }
                        : { status: "unavailable", message: "Waiting to retry Codex limits" };
                }
                lastAttempt = now;
                const requestedKey = key;
                const request = (async () => {
                    const requestOptions = {
                        headers: {
                            Authorization: `Bearer ${credential.access}`,
                            "ChatGPT-Account-Id": accountID,
                            Accept: "application/json",
                        },
                        signal: AbortSignal.any([signal, AbortSignal.timeout(8_000)]),
                    };
                    const response = await fetch(USAGE_URL, requestOptions);
                    if (!response.ok)
                        throw new Error(`Codex usage HTTP ${response.status}`);
                    const snapshot = parseUsage(await response.json());
                    if (!snapshot)
                        throw new Error("Codex usage contains no supported windows");
                    if (snapshot.bankedResets?.availableCount !== 0) {
                        try {
                            const resetResponse = await fetch(RESETS_URL, requestOptions);
                            const resets = resetResponse.ok ? parseResetCredits(await resetResponse.json()) : undefined;
                            snapshot.bankedResets = resets ?? {
                                ...snapshot.bankedResets,
                                detailsStatus: "unavailable",
                            };
                        }
                        catch {
                            snapshot.bankedResets = { ...snapshot.bankedResets, detailsStatus: "unavailable" };
                        }
                    }
                    if (accountKey === requestedKey)
                        cache = snapshot;
                    return snapshot;
                })();
                pending = request;
                try {
                    return { status: "ready", ...await request };
                }
                catch {
                    return cache
                        ? { status: "stale", ...cache, message: "Could not refresh Codex limits" }
                        : { status: "unavailable", message: "Could not fetch Codex limits; check your ChatGPT login" };
                }
                finally {
                    if (pending === request)
                        pending = undefined;
                }
            },
        };
        await ctx.rpc.register(Limits, {
            read: async (input, options) => ({
                ...await handlers.read(input, options),
                config: parseConfig(ctx.options),
            }),
        });
    },
});

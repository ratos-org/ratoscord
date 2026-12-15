import { instead } from "@lib/api/patcher";
import { findByProps } from "@metro";

import type { PluginInstance } from "@lib/addons/plugins/types";
import { replaceTimes } from "./time";

const messageUtil: any = findByProps("sendMessage", "sendBotMessage");
let unpatch: (() => boolean) | undefined;

export default {
    start() {
        if (typeof messageUtil?.sendMessage !== "function") return;
        unpatch = instead("sendMessage", messageUtil, (args, original) => {
            const payload = args?.[1];
            if (payload && typeof payload.content === "string") {
                const next = replaceTimes(payload.content);
                if (next !== payload.content) payload.content = next;
            }
            return original.apply(messageUtil, args);
        });
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
    }
} satisfies PluginInstance;

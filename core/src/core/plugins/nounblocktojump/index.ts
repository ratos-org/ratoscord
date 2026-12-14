import { instead } from "@lib/api/patcher";
import { findByProps } from "@metro";

import type { PluginInstance } from "@lib/addons/plugins/types";

const Blocked: any = findByProps("isBlockedForMessage");

let unpatch: (() => boolean) | undefined;

export default {
    start() {
        if (typeof Blocked?.isBlockedForMessage === "function") {
            unpatch = instead("isBlockedForMessage", Blocked, () => false);
        }
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
    }
} satisfies PluginInstance;

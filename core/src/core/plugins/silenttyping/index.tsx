import { instead } from "@lib/api/patcher";
import { findByProps } from "@metro";

import type { PluginInstance } from "@lib/addons/plugins/types";

let unpatch: (() => boolean) | undefined;

export default {
    start() {
        const Typing = findByProps("startTyping", "stopTyping");
        if (Typing?.startTyping) {
            unpatch = instead("startTyping", Typing, () => undefined);
        }
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
    }
} satisfies PluginInstance;

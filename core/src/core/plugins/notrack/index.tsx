import { instead } from "@lib/api/patcher";
import { findByProps } from "@metro";

import type { PluginInstance } from "@lib/addons/plugins/types";

let unpatch: (() => boolean) | undefined;

export default {
    start() {
        const Analytics = findByProps("track", "trackNetworkAction");
        if (Analytics?.track) {
            unpatch = instead("track", Analytics, () => undefined);
        }
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
    }
} satisfies PluginInstance;

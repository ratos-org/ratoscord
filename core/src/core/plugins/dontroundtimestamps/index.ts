import { findByProps } from "@metro";

import type { PluginInstance } from "@lib/addons/plugins/types";

const moment: any = findByProps("relativeTimeRounding");

export default {
    start() {
        if (typeof moment?.relativeTimeRounding === "function") {
            moment.relativeTimeRounding(Math.floor);
        }
    },
    stop() {
        if (typeof moment?.relativeTimeRounding === "function") {
            moment.relativeTimeRounding(Math.round);
        }
    }
} satisfies PluginInstance;

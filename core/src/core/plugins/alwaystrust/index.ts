import { instead } from "@lib/api/patcher";
import { findByStoreName } from "@metro";

import type { PluginInstance } from "@lib/addons/plugins/types";

const MaskedLinkStore: any = findByStoreName("MaskedLinkStore");

let unpatch: (() => boolean) | undefined;

export default {
    start() {
        if (typeof MaskedLinkStore?.isTrustedDomain === "function") {
            unpatch = instead("isTrustedDomain", MaskedLinkStore, () => true);
        }
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
    }
} satisfies PluginInstance;

import { instead } from "@lib/api/patcher";
import { findByProps, findByStoreName } from "@metro";

import type { PluginInstance } from "@lib/addons/plugins/types";

const RelationshipStore: any = findByStoreName("RelationshipStore");
const MessageRequestStore: any = findByProps("getMessageRequestsCount");

let unpatchers: Array<() => boolean> = [];

export default {
    start() {
        if (typeof RelationshipStore?.getPendingCount === "function") {
            unpatchers.push(instead("getPendingCount", RelationshipStore, () => 0));
        }
        if (typeof MessageRequestStore?.getMessageRequestsCount === "function") {
            unpatchers.push(instead("getMessageRequestsCount", MessageRequestStore, () => 0));
        }
    },
    stop() {
        unpatchers.forEach(u => u?.());
        unpatchers = [];
    }
} satisfies PluginInstance;

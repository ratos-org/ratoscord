import { after } from "@lib/api/patcher";
import { findByStoreName } from "@metro";

import type { PluginInstance } from "@lib/addons/plugins/types";

let unpatch: (() => boolean) | undefined;

export default {
    start() {
        const PendingReplyStore = findByStoreName("PendingReplyStore");
        if (PendingReplyStore?.getPendingReply) {
            unpatch = after("getPendingReply", PendingReplyStore, (_args: unknown[], reply: any) => {
                if (reply) reply.shouldMention = false;
                return reply;
            });
        }
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
    }
} satisfies PluginInstance;

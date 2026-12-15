import { after } from "@lib/api/patcher";
import { findByName } from "@metro";
import { Text } from "@metro/common/components";
import { cloneElement } from "react";
import { View } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";
import { findTimestamp, formatReplyTimestamp } from "./reply";

const candidates = ["ReferencedMessage", "MessageReply", "ReplyQuote"] as const;
const component: any = candidates.reduce<any>((found, name) => found ?? findByName(name, false), undefined);
const KEY = "ratoscord-reply-timestamp";
let unpatch: (() => boolean) | undefined;

function inject(args: any[], ret: any, props: any) {
    try {
        const reference = findTimestamp(props);
        const base = findTimestamp(args?.[1]?.baseMessage ?? args?.[0]?.baseMessage);
        if (!reference || !base) return ret;

        const label = formatReplyTimestamp(reference, base);
        const node = <Text key={KEY} variant="text-xs/medium" color="text-muted">{label}</Text>;
        const children = ret?.props?.children;
        const list = Array.isArray(children) ? children.slice() : children != null ? [children] : [];
        if (list.some((child: any) => child?.key === KEY)) return ret;
        list.push(node);
        if (ret?.props) return cloneElement(ret, undefined, ...list);
        return <View>{ret}{node}</View>;
    } catch {
        return ret;
    }
}

export default {
    start() {
        if (typeof component?.prototype?.render !== "function") return;
        unpatch = after("render", component.prototype, (args, ret) => inject(args, ret, args?.[0]));
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
    }
} satisfies PluginInstance;

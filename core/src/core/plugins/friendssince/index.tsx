import { after } from "@lib/api/patcher";
import { findByProps, findByStoreName } from "@metro";
import { Text as MText } from "@metro/common/components";
import { cloneElement } from "react";
import { Image, View } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";
import { FRIENDS_ICON } from "./icon";

const RelationshipStore: any = findByStoreName("RelationshipStore");
const jsxRuntime = findByProps("jsx", "jsxs");

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function formatSince(raw: any): string | null {
    try {
        const d = new Date(raw);
        if (isNaN(d.getTime())) return null;
        return `${d.getDate()} de ${MONTHS[d.getMonth()]}. de ${d.getFullYear()}`;
    } catch {
        return null;
    }
}

function FriendsSinceLine({ userId }: { userId: string; }) {
    if (!RelationshipStore?.isFriend?.(userId)) return null;
    const since = RelationshipStore.getSince?.(userId);
    const text = since ? formatSince(since) : null;
    if (!text) return null;
    return (
        <View style={{ paddingTop: 14, gap: 4 }}>
            <MText variant="eyebrow" color="text-muted">Amigos desde</MText>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Image
                    source={{ uri: FRIENDS_ICON }}
                    resizeMode="contain"
                    style={{ width: 16, height: 16, tintColor: "#b5bac1" }}
                />
                <MText variant="text-md/semibold">{text}</MText>
            </View>
        </View>
    );
}

let unpatchers: Array<() => boolean> = [];

const wrappers = new WeakMap<Function, Function>();

function appendLine(out: any, userId: string) {
    try {
        const kids = out?.props?.children;
        const arr = Array.isArray(kids) ? kids.slice() : (kids != null ? [kids] : []);
        arr.push(<FriendsSinceLine key="pc-friendssince" userId={userId} />);
        return cloneElement(out, undefined, ...arr);
    } catch {
        return out;
    }
}

function inject(args: any[], ret: any) {
    try {
        const type = args?.[0];
        const name = type?.displayName || type?.name;
        if (name !== "UserProfileAboutMeCard") return;

        const Orig = ret?.type;
        if (typeof Orig === "function") {
            let W = wrappers.get(Orig);
            if (!W) {
                W = function (props: any) {
                    const out = Orig(props);
                    return props?.userId ? appendLine(out, props.userId) : out;
                };
                wrappers.set(Orig, W);
            }
            ret.type = W;
            return;
        }

        const userId = args?.[1]?.userId;
        if (!userId) return;
        return (
            <View>
                {ret}
                <FriendsSinceLine userId={userId} />
            </View>
        );
    } catch {
        return;
    }
}

export default {
    start() {
        if (!jsxRuntime) return;
        unpatchers.push(after("jsx", jsxRuntime, inject));
        unpatchers.push(after("jsxs", jsxRuntime, inject));
    },
    stop() {
        unpatchers.forEach(u => u?.());
        unpatchers = [];
    }
} satisfies PluginInstance;

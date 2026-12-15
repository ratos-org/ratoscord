import { after } from "@lib/api/patcher";
import { findByName, findByProps, findByStoreName } from "@metro";
import { Text } from "@metro/common/components";
import { Pressable, View } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";

const ChatInputContextBar: any = findByName("ChatInputContextBar", false);
const selectedChannel: any = findByStoreName("SelectedChannelStore");
const messageActions: any = findByProps("jumpToMessage");
let unpatch: (() => boolean) | undefined;

function JumpButton() {
    const channelId = selectedChannel?.getChannelId?.();
    if (!channelId || typeof messageActions?.jumpToMessage !== "function") return null;

    return (
        <View style={{ width: "100%", alignItems: "flex-end", paddingHorizontal: 12, paddingTop: 4 }}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ir para o início do canal"
                onPress={() => {
                    try {
                        messageActions.jumpToMessage({ channelId, messageId: channelId, flash: false, jumpType: "INSTANT" });
                    } catch { }
                }}
                style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(24,196,108,0.16)", borderRadius: 14, paddingVertical: 5, paddingHorizontal: 12 }}
            >
                <Text variant="text-sm/semibold" style={{ color: "#18C46C" }}>↑ Início</Text>
            </Pressable>
        </View>
    );
}

export default {
    start() {
        if (!ChatInputContextBar) return;
        unpatch = after("default", ChatInputContextBar, (_args: unknown[], ret: any) => {
            try {
                const button = <JumpButton key="ratoscord-jump-to-top" />;
                if (ret?.props) {
                    const kids = ret.props.children;
                    return { ...ret, props: { ...ret.props, children: [button, ...(Array.isArray(kids) ? kids : [kids])] } };
                }
                return <View>{button}</View>;
            } catch {
                return ret;
            }
        });
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
    }
} satisfies PluginInstance;

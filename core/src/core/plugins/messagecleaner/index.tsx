import { findAssetId } from "@lib/api/assets";
import { registerCommand } from "@lib/api/commands";
import { after } from "@lib/api/patcher";
import { showSheet } from "@lib/ui/sheets";
import { findByName, findByStoreName } from "@metro";
import { Text } from "@metro/common/components";
import { Image, Pressable, View } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";
import CleanerPanel, { CLEANER_SHEET_KEY } from "./CleanerPanel";
import { TRASH_ICON_PNG } from "./icon";

const ChatInputContextBar: any = findByName("ChatInputContextBar", false);
const SelectedChannelStore: any = findByStoreName("SelectedChannelStore");
const ChannelStore: any = findByStoreName("ChannelStore");
const TRASH_ICON = findAssetId("TrashIcon") ?? findAssetId("ic_trash") ?? findAssetId("trash");

function openCleaner(channelId: string) {
    const ch = ChannelStore?.getChannel?.(channelId);
    showSheet(CLEANER_SHEET_KEY, CleanerPanel, {
        channelId,
        channelName: ch?.name || "Mensagem Direta"
    });
}

function CleanerButton() {
    const channelId = SelectedChannelStore?.getChannelId?.();
    if (!channelId) return null;
    return (
        <View style={{ width: "100%", alignItems: "flex-end", paddingHorizontal: 12, paddingTop: 4 }}>
            <Pressable
                onPress={() => openCleaner(channelId)}
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    backgroundColor: "rgba(127,127,127,0.18)",
                    borderRadius: 14,
                    paddingVertical: 5,
                    paddingHorizontal: 12
                }}
            >
                <Image
                    source={TRASH_ICON ?? { uri: TRASH_ICON_PNG }}
                    resizeMode="contain"
                    style={{ width: 15, height: 15, tintColor: "#dbdee1" }}
                />
                <Text variant="text-sm/semibold" style={{ color: "#dbdee1" }}>Limpar</Text>
            </Pressable>
        </View>
    );
}

let unregister: (() => void) | undefined;
let unpatchBar: (() => boolean) | undefined;

export default {
    start() {
        unregister = registerCommand({
            name: "clean",
            description: "Abre o painel pra apagar suas mensagens neste chat (ToS risk).",
            shouldHide: () => true,
            options: [],
            execute(_args, ctx) {
                const channel = ctx.channel;
                if (!channel?.id) return;
                openCleaner(channel.id);
            }
        });

        if (ChatInputContextBar) {
            unpatchBar = after("default", ChatInputContextBar, (_args: unknown[], ret: any) => {
                try {
                    const btn = <CleanerButton key="pc-cleaner-btn" />;
                    if (ret?.props) {
                        const kids = ret.props.children;
                        return { ...ret, props: { ...ret.props, children: [btn, ...(Array.isArray(kids) ? kids : [kids])] } };
                    }
                    return <View>{btn}</View>;
                } catch {}
            });
        }
    },
    stop() {
        unregister?.();
        unregister = undefined;
        unpatchBar?.();
        unpatchBar = undefined;
    }
} satisfies PluginInstance;

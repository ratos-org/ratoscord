import { instead } from "@lib/api/patcher";
import { awaitStorage, createStorage, useObservable } from "@lib/api/storage";
import { findByProps, findByStoreName } from "@metro";
import { TableRowGroup, TableSwitchRow, Text, TextInput } from "@metro/common/components";
import { ScrollView } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";
import { PingSettings, PingMessage, shouldThrottle } from "./logic";

const settings = createStorage<PingSettings>("plugins/ratoscord.onepingperdm/settings.json", {
    dflt: {
        channelToAffect: "both_dms",
        allowMentions: false,
        allowEveryone: false,
        ignoreUsers: ""
    }
});

const notifications: any = findByProps("getDesktopType", "playNotificationSound");
const channelStore: any = findByStoreName("ChannelStore");
const readState: any = findByStoreName("ReadStateStore");
const userStore: any = findByStoreName("UserStore");
let unpatch: (() => boolean) | undefined;

function SettingsComponent() {
    useObservable([settings]);
    return (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <Text variant="text-md/normal" color="text-muted">
                Em DMs, apenas a primeira mensagem não lida toca o som de notificação. Ler as mensagens libera um novo ping.
            </Text>
            <TableRowGroup title="DMs">
                <TableSwitchRow
                    label="Afectar DMs de usuário"
                    value={settings.channelToAffect !== "group_dm"}
                    onValueChange={value => { settings.channelToAffect = value ? (settings.channelToAffect === "group_dm" ? "both_dms" : "user_dm") : "group_dm"; }}
                />
                <TableSwitchRow
                    label="Afectar grupos"
                    value={settings.channelToAffect !== "user_dm"}
                    onValueChange={value => { settings.channelToAffect = value ? (settings.channelToAffect === "user_dm" ? "both_dms" : "group_dm") : "user_dm"; }}
                />
                <TableSwitchRow
                    label="Permitir pings de menção"
                    value={settings.allowMentions}
                    onValueChange={value => { settings.allowMentions = value; }}
                />
                <TableSwitchRow
                    label="Permitir @everyone em grupos"
                    value={settings.allowEveryone}
                    onValueChange={value => { settings.allowEveryone = value; }}
                />
                <TextInput
                    label="IDs ignorados (separados por vírgula)"
                    value={settings.ignoreUsers}
                    onChange={value => { settings.ignoreUsers = value; }}
                />
            </TableRowGroup>
        </ScrollView>
    );
}

function findMessage(args: any[]): PingMessage | undefined {
    return args.find(arg => arg && typeof arg === "object" && typeof arg.id === "string" && typeof arg.channel_id === "string");
}

export default {
    ready: awaitStorage(settings),
    SettingsComponent,
    start() {
        if (typeof notifications?.playNotificationSound !== "function") return;

        unpatch = instead("playNotificationSound", notifications, (args, original) => {
            const message = findMessage(args);
            if (!message) return original.apply(notifications, args);

            const channelType = channelStore?.getChannel?.(message.channel_id)?.type;
            const oldestUnread = readState?.getOldestUnreadMessageId?.(message.channel_id);
            if (shouldThrottle(message, settings, userStore?.getCurrentUser?.()?.id, channelType, oldestUnread)) return;
            return original.apply(notifications, args);
        });
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
    }
} satisfies PluginInstance;

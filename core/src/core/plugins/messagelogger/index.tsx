import { intercept } from "@lib/api/flux";
import { awaitStorage, createStorage, useObservable } from "@lib/api/storage";
import { findByStoreName } from "@metro";
import { TableRowGroup, TableSwitchRow, Text as MText } from "@metro/common/components";
import { ScrollView } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";

const MessageStore = findByStoreName("MessageStore");
const UserStore = findByStoreName("UserStore");

const DELETED_MARK = "🗑️";

interface MLSettings {
    ignoreBots: boolean;
    ignoreSelf: boolean;
}
const storage = createStorage<MLSettings>("plugins/ratoscord.messagelogger/settings.json", {
    dflt: { ignoreBots: false, ignoreSelf: false }
});

let unintercept: (() => void) | undefined;

function shouldKeep(msg: any): boolean {
    if (!msg) return false;
    if (storage.ignoreBots && msg.author?.bot) return false;
    if (storage.ignoreSelf && msg.author?.id === UserStore?.getCurrentUser?.()?.id) return false;
    return true;
}

function SettingsComponent() {
    useObservable([storage]);
    return (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 16, gap: 16 }}>
            <MText variant="text-md/normal" color="text-muted" style={{ paddingHorizontal: 16 }}>
                Mantém mensagens apagadas visíveis no chat (marcadas com {DELETED_MARK}) em vez de sumirem.
            </MText>
            <TableRowGroup title="Ignorar">
                <TableSwitchRow
                    label="Ignorar bots"
                    subLabel="Não guardar mensagens apagadas de bots."
                    value={storage.ignoreBots}
                    onValueChange={(v: boolean) => { storage.ignoreBots = v; }}
                />
                <TableSwitchRow
                    label="Ignorar minhas mensagens"
                    subLabel="Não guardar suas próprias mensagens apagadas."
                    value={storage.ignoreSelf}
                    onValueChange={(v: boolean) => { storage.ignoreSelf = v; }}
                />
            </TableRowGroup>
        </ScrollView>
    );
}

export default {
    ready: awaitStorage(storage),
    SettingsComponent,
    start() {
        unintercept = intercept((payload: any) => {
            if (payload.type !== "MESSAGE_DELETE") return;

            const msg = MessageStore?.getMessage?.(payload.channelId, payload.id);
            if (msg?.deleted || !shouldKeep(msg)) return;

            const content = typeof msg.content === "string" ? msg.content : "";
            return {
                type: "MESSAGE_UPDATE",
                message: {
                    ...msg,
                    deleted: true,
                    content: content ? `${DELETED_MARK} ${content}` : DELETED_MARK
                }
            };
        });
    },
    stop() {
        unintercept?.();
    }
} satisfies PluginInstance;

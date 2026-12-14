import { after, before } from "@lib/api/patcher";
import { awaitStorage, createStorage, useObservable } from "@lib/api/storage";
import { findByName, findByProps, findByStoreName } from "@metro";
import { TableRow, TableRowGroup, Text as MText } from "@metro/common/components";
import { ScrollView } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";

const UserStore = findByStoreName("UserStore");
const jsxRuntime = findByProps("jsx", "jsxs");
const RowManager: any = findByName("RowManager");

interface SMYNSettings {
    mode: string;
}
const storage = createStorage<SMYNSettings>("plugins/ratoscord.showmeyourname/settings.json", {
    dflt: { mode: "both" }
});

const realUsername = (userId: string): string | null => {
    try {
        const u = UserStore.getUser(userId);
        return u?.username ?? null;
    } catch {
        return null;
    }
};

function tweak(props: any) {
    if (!props || storage.mode === "nick") return;
    const userId = props.userId ?? props.user?.id;
    if (!userId) return;

    const username = realUsername(userId);
    if (!username) return;

    const shown = props.username ?? props.name ?? props.nick;
    if (typeof shown !== "string") {
        if ("username" in props) props.username = username;
        return;
    }
    if (shown.toLowerCase() === username.toLowerCase() || shown.toLowerCase().endsWith(` (@${username.toLowerCase()})`)) return;

    const next = storage.mode === "username" ? username : `${shown} (@${username})`;
    if ("username" in props) props.username = next;
    else if ("name" in props) props.name = next;
    else if ("nick" in props) props.nick = next;
}

let unpatchers: Array<() => boolean> = [];

function inject(args: any[]) {
    try {
        const type = args?.[0];
        const name = type?.displayName || type?.name;
        if (name === "Username" || name === "DisplayName") tweak(args?.[1]);
    } catch {}
}

function foldName(shown: string, username: string): string | null {
    if (storage.mode === "username") return "​" + username;
    if (typeof shown !== "string") return null;
    const label = shown.toLowerCase();
    const handle = username.toLowerCase();
    if (label === handle || label.endsWith(` (@${handle})`)) return null;
    return `${shown} (@${username})`;
}

function patchRow(args: any[], ret: any) {
    try {
        if (storage.mode === "nick") return;
        const row = args?.[0];
        const message = ret?.message;
        if (!message || row?.rowType !== 1 || message.username == null) return;

        const user = row?.message?.author;
        if (!user?.username) return;
        if (user.bot && user.discriminator === "0000") return;

        const nick = row?.message?.nick;
        const base = (nick && nick.toLowerCase() !== user.username.toLowerCase()) ? nick : message.username;
        const next = foldName(base, user.username);
        if (next) message.username = next;

        const reply = message.referencedMessage?.message;
        if (reply?.username != null) {
            const ru = UserStore.getUser(reply.authorId);
            if (ru?.username && !(ru.bot && ru.discriminator === "0000")) {
                const mentions = reply.username.startsWith("@");
                const rnext = foldName(reply.username.replace(/^@/, ""), ru.username);
                if (rnext) reply.username = (mentions ? "@" : "") + rnext;
            }
        }
    } catch {}
}

const MODES = [
    { key: "both", label: "Apelido e @username", sub: "Ex.: Ygor (@bugaram)" },
    { key: "username", label: "Só @username", sub: "Sempre mostra o nome real da conta." },
    { key: "nick", label: "Padrão do Discord", sub: "Não muda nada (desliga o efeito)." }
];

function SettingsComponent() {
    useObservable([storage]);
    return (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 16, gap: 16 }}>
            <MText variant="text-md/normal" color="text-muted" style={{ paddingHorizontal: 16 }}>
                Mostra o @username real da conta junto do apelido nos nomes do chat e no perfil.
            </MText>
            <TableRowGroup title="Como mostrar">
                {MODES.map(m => (
                    <TableRow
                        key={m.key}
                        label={m.label}
                        subLabel={m.sub}
                        trailing={storage.mode === m.key ? <MText variant="text-md/semibold" color="text-brand">✓</MText> : undefined}
                        onPress={() => { storage.mode = m.key; }}
                    />
                ))}
            </TableRowGroup>
        </ScrollView>
    );
}

export default {
    ready: awaitStorage(storage),
    SettingsComponent,
    start() {
        if (RowManager?.prototype?.generate) {
            unpatchers.push(after("generate", RowManager.prototype, patchRow));
        }
        if (jsxRuntime) {
            unpatchers.push(before("jsx", jsxRuntime, inject));
            unpatchers.push(before("jsxs", jsxRuntime, inject));
        }
    },
    stop() {
        unpatchers.forEach(u => u?.());
        unpatchers = [];
    }
} satisfies PluginInstance;

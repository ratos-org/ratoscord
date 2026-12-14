import { after } from "@lib/api/patcher";
import { awaitStorage, createStorage, useObservable } from "@lib/api/storage";
import { findByStoreName } from "@metro";
import { TableRowGroup, TableSwitchRow, Text } from "@metro/common/components";
import { ScrollView } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";

const UserProfileStore = findByStoreName("UserProfileStore");

interface FPTSettings {
    nitroFirst: boolean;
}
const storage = createStorage<FPTSettings>("plugins/ratoscord.fakeprofilethemes/settings.json", {
    dflt: { nitroFirst: true }
});

function decode(bio: string | null | undefined): number[] | null {
    if (bio == null) return null;
    const match = bio.match(
        /\u{e005b}\u{e0023}([\u{e0061}-\u{e0066}\u{e0041}-\u{e0046}\u{e0030}-\u{e0039}]{1,6})\u{e002c}\u{e0023}([\u{e0061}-\u{e0066}\u{e0041}-\u{e0046}\u{e0030}-\u{e0039}]{1,6})\u{e005d}/u
    );
    if (!match) return null;
    return match.slice(1).map(color =>
        parseInt(Array.from(color, char => String.fromCharCode(char.codePointAt(0)! - 0xe0000)).join(""), 16)
    );
}

let cache = new WeakMap<object, { bio: string; profile: object; }>();

function apply(profile: any): any {
    if (typeof profile?.bio !== "string" || !profile.bio) return profile;
    if (storage.nitroFirst && profile.themeColors) return profile;

    const cached = cache.get(profile);
    if (cached && cached.bio === profile.bio) return cached.profile;

    const colors = decode(profile.bio);
    const themed = colors ? { ...profile, themeColors: colors } : profile;
    cache.set(profile, { bio: profile.bio, profile: themed });
    return themed;
}

let unpatch: (() => boolean) | null = null;

function SettingsComponent() {
    useObservable([storage]);
    return (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 16, gap: 16 }}>
            <Text variant="text-md/normal" color="text-muted" style={{ paddingHorizontal: 16 }}>
                Mostra as cores de perfil que outras pessoas esconderam na bio (codificação 3y3 do
                desktop). Quem colorir o perfil no PC aparece colorido aqui também.
            </Text>
            <TableRowGroup title="Opções">
                <TableSwitchRow
                    label="Priorizar tema do Nitro"
                    subLabel="Se a pessoa tiver um tema de Nitro real, mostra ele em vez da cor da bio."
                    value={storage.nitroFirst}
                    onValueChange={(v: boolean) => { storage.nitroFirst = v; }}
                />
            </TableRowGroup>
        </ScrollView>
    );
}

export default {
    ready: awaitStorage(storage),
    SettingsComponent,
    start() {
        if (!UserProfileStore?.getUserProfile) return;
        unpatch = after("getUserProfile", UserProfileStore, (_args: unknown[], ret: any) => apply(ret));
    },
    stop() {
        unpatch?.();
        unpatch = null;
        cache = new WeakMap();
    }
} satisfies PluginInstance;

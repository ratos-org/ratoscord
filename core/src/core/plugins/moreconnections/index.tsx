import { after } from "@lib/api/patcher";
import { awaitStorage, createStorage, useObservable } from "@lib/api/storage";
import { findByStoreName } from "@metro";
import { Button, Text, TextInput } from "@metro/common/components";
import { useState } from "react";
import { ScrollView, View } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";

const platforms = [{ id: "instagram", name: "Instagram" }, { id: "lastfm", name: "Last.fm" }];
const storage = createStorage<Record<string, Record<string, string>>>("plugins/ratoscord.moreconnections/settings.json");
const UserStore = findByStoreName("UserStore");
const UserProfileStore = findByStoreName("UserProfileStore");
let unpatch: (() => boolean) | undefined;
let mergedProfiles = new WeakMap<object, { handles: object; profile: object; }>();

function SettingsComponent() {
    useObservable([storage]);
    const userId: string | undefined = UserStore?.getCurrentUser?.()?.id;
    if (!userId) return <Text>Entre no Discord para configurar suas conexões.</Text>;
    return <ConnectionSettings key={userId} userId={userId} />;
}

function ConnectionSettings({ userId }: { userId: string; }) {
    const [drafts, setDrafts] = useState(() => ({ ...storage[userId] }));

    function save() {
        storage[userId] = Object.fromEntries(platforms.flatMap(({ id }) => {
            const value = drafts[id]?.trim().replace(/^@+/, "").slice(0, 100);
            return value && /^[A-Za-z0-9._-]+$/.test(value) && value !== "." && value !== ".."
                ? [[id, value]]
                : [];
        }));
        setDrafts({ ...storage[userId] });
        UserProfileStore?.emitChange?.();
    }

    return (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
            <Text variant="text-md/normal" color="text-muted">
                Estas conexões aparecem no seu perfil somente neste aparelho. Deixe um campo vazio para remover a conexão.
            </Text>
            {platforms.map(({ id, name }) => (
                <View key={id} style={{ gap: 8 }}>
                    <Text variant="text-md/semibold">{name}</Text>
                    <TextInput value={drafts[id] ?? ""} onChange={(value: string) => setDrafts({ ...drafts, [id]: value })} />
                </View>
            ))}
            <Button size="md" variant="primary" text="Salvar conexões" onPress={save} />
        </ScrollView>
    );
}

export default {
    ready: awaitStorage(storage),
    SettingsComponent,
    start() {
        if (!UserProfileStore?.getUserProfile) throw new Error("Perfil indisponível nesta versão do Discord.");
        unpatch = after("getUserProfile", UserProfileStore, ([userId], profile) => {
            if (!profile || userId !== UserStore?.getCurrentUser?.()?.id) return;
            const handles = storage[userId];
            if (!handles) return;
            const cached = mergedProfiles.get(profile);
            if (cached?.handles === handles) return cached.profile;

            const accounts: Array<{ type: string; name: string; }> = profile.connectedAccounts ?? [];
            const extra = platforms.flatMap(({ id }) => {
                const name = handles[id];
                if (!name || accounts.some(account => account.type === id && account.name?.toLowerCase() === name.toLowerCase())) return [];
                return [{ type: id, id: `${id}:${name}`, name, verified: false }];
            });
            const merged = extra.length ? { ...profile, connectedAccounts: [...accounts, ...extra] } : profile;
            mergedProfiles.set(profile, { handles, profile: merged });
            return merged;
        });
        UserProfileStore?.emitChange?.();
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
        mergedProfiles = new WeakMap();
        UserProfileStore?.emitChange?.();
    }
} satisfies PluginInstance;

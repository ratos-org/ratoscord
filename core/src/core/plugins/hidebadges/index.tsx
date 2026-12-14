import type { PluginInstance } from "@lib/addons/plugins/types";
import { after } from "@lib/api/patcher";
import { awaitStorage, createStorage, useObservable } from "@lib/api/storage";
import { findByName, findByStoreName } from "@metro";
import { TableRowGroup, TableSwitchRow, Text } from "@metro/common/components";
import { ScrollView } from "react-native";

interface Badge {
    id: string;
    description?: string;
}

const storage = createStorage<Record<string, string[]>>("plugins/ratoscord.hidebadges/settings.json");
const UserStore = findByStoreName("UserStore");
const ProfileStore = findByStoreName("UserProfileStore");
let unpatch: (() => boolean) | undefined;

function SettingsComponent() {
    useObservable([storage]);
    const userId: string | undefined = UserStore?.getCurrentUser?.()?.id;
    const badges: Badge[] | undefined = userId ? ProfileStore?.getUserProfile?.(userId)?.badges : undefined;
    const hidden = userId ? storage[userId] ?? [] : [];

    return (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
            <Text variant="text-md/normal" color="text-muted">
                Escolha quais insígnias do seu perfil ficam ocultas neste aparelho.
            </Text>
            {userId && badges?.length ? (
                <TableRowGroup title="Minhas insígnias">
                    {badges.map(badge => <TableSwitchRow
                        key={badge.id}
                        label={badge.description ?? badge.id}
                        value={!hidden.includes(badge.id)}
                        onValueChange={visible => {
                            const previous = storage[userId] ?? [];
                            storage[userId] = visible ? previous.filter(id => id !== badge.id) : [...new Set([...previous, badge.id])];
                            ProfileStore?.emitChange?.();
                        }}
                    />)}
                </TableRowGroup>
            ) : <Text variant="text-md/normal" color="text-muted">Abra seu perfil para carregar suas insígnias.</Text>}
        </ScrollView>
    );
}

export default {
    ready: awaitStorage(storage),
    SettingsComponent,
    start() {
        const useBadges = findByName("useBadges", false);
        if (!useBadges) throw new Error("Insígnias indisponíveis nesta versão do Discord.");
        unpatch = after("default", useBadges, ([user], badges) => {
            if (!Array.isArray(badges) || !user?.userId || user.userId !== UserStore?.getCurrentUser?.()?.id) return;
            const hidden = storage[user.userId];
            if (hidden?.length) return badges.filter(badge => !badge || !hidden.includes(badge.id));
        });
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
    }
} satisfies PluginInstance;

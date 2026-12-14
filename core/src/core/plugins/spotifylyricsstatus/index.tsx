import { awaitStorage, createStorage, useObservable } from "@lib/api/storage";
import { logger } from "@lib/utils/logger";
import { findByProps, findByStoreName } from "@metro";
import { TableRow, TableRowGroup, TableSwitchRow, Text, TextInput } from "@metro/common/components";
import { AppState, ScrollView } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";
import { findLineIndex, getLyrics, SyncedLine } from "./lyrics";

interface Settings {
    emoji: string;
    onlySyncedLyrics: boolean;
    fallbackToTrackName: boolean;
    maxLength: number;
}

interface Activity {
    name?: string;
    sync_id?: string;
    details?: string;
    state?: string;
    assets?: { large_text?: string; };
    timestamps?: { start?: number; end?: number; };
}

interface Store {
    addChangeListener?: (listener: () => void) => void;
    removeChangeListener?: (listener: () => void) => void;
}

const storage = createStorage<Settings>("plugins/ratoscord.spotifylyricsstatus/settings.json", {
    dflt: { emoji: "🎵", onlySyncedLyrics: true, fallbackToTrackName: true, maxLength: 128 }
});
const writeInterval = 4000;
let dispose: (() => void) | undefined;

function SettingsComponent() {
    useObservable([storage]);
    return (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
            <Text variant="text-md/normal" color="text-muted">
                Exibe a letra no status enquanto o Discord está aberto. O LRCLIB recebe título, artista, álbum e duração para encontrar a letra.
            </Text>
            <TableRowGroup title="Opções">
                <TableRow label="Emoji" trailing={
                    <TextInput
                        value={storage.emoji}
                        onChange={(value: string) => { storage.emoji = value; }}
                        style={{ minWidth: 60, textAlign: "center" }}
                    />
                } />
                <TableSwitchRow label="Apenas letras sincronizadas" subLabel="Quando desligado, uma letra sem tempos usa só a primeira linha."
                    value={storage.onlySyncedLyrics} onValueChange={value => { storage.onlySyncedLyrics = value; }} />
                <TableSwitchRow label="Mostrar a faixa quando não houver letra"
                    value={storage.fallbackToTrackName} onValueChange={value => { storage.fallbackToTrackName = value; }} />
            </TableRowGroup>
        </ScrollView>
    );
}

export default {
    ready: awaitStorage(storage),
    SettingsComponent,
    start() {
        const spotify: (Store & { getActivity?: () => Activity | undefined; }) | undefined = findByStoreName("SpotifyStore");
        const presence: (Store & { findActivity?: (predicate: (activity: Activity) => boolean) => Activity | undefined; }) | undefined =
            findByStoreName("SelfPresenceStore");
        const actions = findByProps("updateRemoteSettings");
        if (!actions?.updateRemoteSettings) throw new Error("Status personalizado indisponível nesta versão do Discord.");

        let trackId: string | undefined;
        let lines: SyncedLine[] = [];
        let plain: string | undefined;
        let request: AbortController | undefined;
        let timer: ReturnType<typeof setTimeout>;
        let statusKey = "";
        let lastWrite = 0;
        let stopped = false;
        let active = AppState.currentState == null || AppState.currentState === "active";
        const stores = [spotify, presence].filter(store => store?.addChangeListener && store.removeChangeListener);

        function activityForStatus() {
            if (!active) return;
            try {
                const activity = spotify?.getActivity?.();
                if (activity?.sync_id) return activity;
            } catch {}
            try {
                return presence?.findActivity?.(item => item?.name === "Spotify" && Boolean(item.sync_id));
            } catch {
                return undefined;
            }
        }

        function publish(text: string) {
            const limit = Math.max(2, Math.min(storage.maxLength || 128, 128));
            const body = text.length > limit ? text.slice(0, limit - 1).replace(/[\uD800-\uDBFF]$/, "") + "…" : text;
            const emoji = body ? storage.emoji?.trim() || null : null;
            const key = body ? JSON.stringify([body, emoji]) : "";
            if (statusKey === key) return;
            lastWrite = Date.now();
            statusKey = key;
            try {
                Promise.resolve(actions.updateRemoteSettings({
                    customStatus: { text: body || null, emojiName: emoji, emojiId: null, expiresAtMs: null }
                })).catch(error => logger.error("Não foi possível atualizar o status.", error));
            } catch (error) {
                logger.error("Não foi possível atualizar o status.", error);
            }
        }

        function update() {
            clearTimeout(timer);
            if (stopped) return;
            const now = Date.now();
            const activity = activityForStatus();
            const end = Number(activity?.timestamps?.end) || 0;
            if (!activity?.sync_id || (end && end <= now)) {
                trackId = undefined;
                request?.abort();
                publish("");
                if (active && !stores.length) timer = setTimeout(update, 5000);
                return;
            }

            const start = Number(activity.timestamps?.start) || 0;
            if (trackId !== activity.sync_id) {
                lines = [];
                plain = undefined;
                if (request) {
                    request.abort();
                } else {
                    trackId = activity.sync_id;
                    const controller = request = new AbortController();
                    const timeout = setTimeout(() => controller.abort(), 8000);
                    void getLyrics({
                        id: trackId,
                        title: activity.details?.trim() ?? "",
                        artist: activity.state?.trim() ?? "",
                        album: activity.assets?.large_text?.trim(),
                        duration: start && end > start ? Math.round((end - start) / 1000) : undefined
                    }, controller.signal).then(lyrics => {
                        if (controller.signal.aborted || stopped || !lyrics) return;
                        lines = lyrics.lines;
                        plain = lyrics.plain;
                    }).catch(error => {
                        if (!controller.signal.aborted) logger.warn("Não foi possível buscar a letra.", error);
                    }).finally(() => {
                        clearTimeout(timeout);
                        if (request === controller) request = undefined;
                        update();
                    });
                }
            }

            const index = start ? findLineIndex(lines, now - start) : -1;
            const fallback = storage.fallbackToTrackName ? [activity.details, activity.state].filter(Boolean).join(" — ") : "";
            const text = lines[index]?.text || (!lines.length && !storage.onlySyncedLyrics ? plain : "") || fallback;
            const wait = lastWrite + writeInterval - now;
            if (wait <= 0) publish(text);
            const nextLine = start && lines[index + 1] ? start + lines[index + 1].time : Infinity;
            const nextCheck = Math.min(end || Infinity, nextLine, wait > 0 ? now + wait : Infinity, stores.length ? Infinity : now + 5000);
            if (Number.isFinite(nextCheck)) timer = setTimeout(update, Math.max(50, nextCheck - now));
        }

        const subscription = AppState.addEventListener("change", state => {
            active = state === "active";
            update();
        });
        for (const store of stores) store?.addChangeListener?.(update);
        dispose = () => {
            stopped = true;
            subscription.remove();
            for (const store of stores) store?.removeChangeListener?.(update);
            clearTimeout(timer);
            request?.abort();
            publish("");
        };
        update();
    },
    stop() {
        dispose?.();
        dispose = undefined;
    }
} satisfies PluginInstance;

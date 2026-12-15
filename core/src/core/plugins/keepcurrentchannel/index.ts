import { awaitStorage, createStorage } from "@lib/api/storage";
import { findByProps, findByStoreName } from "@metro";
import { FluxDispatcher } from "@metro/common";

import type { PluginInstance } from "@lib/addons/plugins/types";

interface PreviousChannel {
    guildId?: string | null;
    channelId?: string | null;
}

const storage = createStorage<PreviousChannel>("plugins/ratoscord.keepcurrentchannel/channel.json", { dflt: {} });
const selectedChannel: any = findByStoreName("SelectedChannelStore");
const selectedGuild: any = findByStoreName("SelectedGuildStore");
const channelStore: any = findByStoreName("ChannelStore");
const router: any = findByProps("transitionToGuild");

let switching = false;
let started = false;
let disposer: (() => void) | undefined;

function restore(channel: PreviousChannel) {
    if (!channel?.channelId || !channelStore?.hasChannel?.(channel.channelId)) return;
    if (typeof router?.transitionToGuild !== "function") return;
    try {
        router.transitionToGuild(channel.guildId || "@me", channel.channelId);
    } catch { }
}

function dispatch(event: any) {
    if (event?.type === "LOGOUT") {
        switching = Boolean(event.isSwitchingAccount);
        return;
    }

    if (event?.type === "CONNECTION_OPEN") {
        if (!switching) return;
        switching = false;
        if (storage.channelId) restore({ guildId: storage.guildId, channelId: storage.channelId });
        return;
    }

    if (event?.type === "CHANNEL_SELECT" && !switching && started) {
        storage.guildId = event.guildId;
        storage.channelId = event.channelId;
    }
}

export default {
    ready: awaitStorage(storage),
    start() {
        if (!selectedChannel || !selectedGuild || !FluxDispatcher?.subscribe) return;

        if (!storage.channelId) {
            storage.guildId = selectedGuild.getGuildId?.() ?? null;
            storage.channelId = selectedChannel.getChannelId?.() ?? null;
        } else {
            restore({ guildId: storage.guildId, channelId: storage.channelId });
        }

        started = true;
        FluxDispatcher.subscribe("LOGOUT", dispatch);
        FluxDispatcher.subscribe("CONNECTION_OPEN", dispatch);
        FluxDispatcher.subscribe("CHANNEL_SELECT", dispatch);
        disposer = () => {
            FluxDispatcher.unsubscribe("LOGOUT", dispatch);
            FluxDispatcher.unsubscribe("CONNECTION_OPEN", dispatch);
            FluxDispatcher.unsubscribe("CHANNEL_SELECT", dispatch);
        };
    },
    stop() {
        disposer?.();
        disposer = undefined;
        started = false;
        switching = false;
    }
} satisfies PluginInstance;

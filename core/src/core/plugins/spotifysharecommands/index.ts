import { registerCommand } from "@lib/api/commands";
import { ApplicationCommandOptionType } from "@lib/api/commands/types";
import { findByStoreName } from "@metro";
import { messageUtil } from "@metro/common";

import type { PluginInstance } from "@lib/addons/plugins/types";

interface Track {
    id: string | null;
    album?: { id?: string; };
    artists?: Array<{ external_urls?: { spotify?: string; }; }>;
}

const spotify: any = findByStoreName("SpotifyStore");
let unregister: Array<() => void> = [];

function share(name: string, url: (track: Track) => string | undefined) {
    return registerCommand({
        name,
        description: `Compartilha a música atual do Spotify no chat (/${name}).`,
        shouldHide: () => true,
        options: [{
            name: "message",
            description: "Mensagem extra",
            type: ApplicationCommandOptionType.STRING
        }],
        execute(args, ctx) {
            const track: Track | undefined = spotify?.getTrack?.();
            if (!track) {
                messageUtil.sendBotMessage(ctx.channel.id, "Você não está ouvindo nada no Spotify.");
                return;
            }
            if (track.id == null) {
                messageUtil.sendBotMessage(ctx.channel.id, "Não foi possível encontrar a música no Spotify.");
                return;
            }
            const value = url(track);
            if (!value) {
                messageUtil.sendBotMessage(ctx.channel.id, "Informação indisponível para esta música.");
                return;
            }
            const extra = String(args.find(arg => arg.name === "message")?.value ?? "").trim();
            return { content: extra ? `${extra} ${value}` : value };
        }
    });
}

export default {
    start() {
        if (typeof spotify?.getTrack !== "function") return;
        unregister = [
            share("track", track => `https://open.spotify.com/track/${track.id}`),
            share("album", track => track.album?.id ? `https://open.spotify.com/album/${track.album.id}` : undefined),
            share("artist", track => track.artists?.[0]?.external_urls?.spotify)
        ];
    },
    stop() {
        unregister.forEach(unregisterCommand => unregisterCommand());
        unregister = [];
    }
} satisfies PluginInstance;

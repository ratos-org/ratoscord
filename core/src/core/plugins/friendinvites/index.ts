import { registerCommand } from "@lib/api/commands";
import { findByProps } from "@metro";
import { messageUtil } from "@metro/common";

import type { PluginInstance } from "@lib/addons/plugins/types";
import { formatInvite, formatInviteList } from "./format";

interface FriendInviteApi {
    createFriendInvite?: () => Promise<{ code: string; expires_at?: string; max_uses?: number; }>;
    getAllFriendInvites?: () => Promise<Array<{ code: string; expires_at?: string; max_uses?: number; uses?: number; }>>;
    revokeFriendInvites?: () => Promise<unknown>;
}

const inviteApi: FriendInviteApi | undefined = findByProps("createFriendInvite");
let unregister: Array<() => void> = [];

function reply(channelId: string, content: string) {
    messageUtil.sendBotMessage(channelId, content);
}

async function fail(channelId: string, error: unknown) {
    reply(channelId, `Não foi possível concluir: ${error instanceof Error ? error.message : String(error)}`);
}

export default {
    start() {
        if (!inviteApi) return;

        if (typeof inviteApi.createFriendInvite === "function") {
            unregister.push(registerCommand({
                name: "create-friend-invite",
                description: "Cria um convite de amizade.",
                shouldHide: () => true,
                options: [],
                async execute(_args, ctx) {
                    try {
                        reply(ctx.channel.id, formatInvite(await inviteApi.createFriendInvite!()));
                    } catch (error) {
                        await fail(ctx.channel.id, error);
                    }
                }
            }));
        }

        if (typeof inviteApi.getAllFriendInvites === "function") {
            unregister.push(registerCommand({
                name: "view-friend-invites",
                description: "Lista seus convites de amizade ativos.",
                shouldHide: () => true,
                options: [],
                async execute(_args, ctx) {
                    try {
                        reply(ctx.channel.id, formatInviteList(await inviteApi.getAllFriendInvites!()));
                    } catch (error) {
                        await fail(ctx.channel.id, error);
                    }
                }
            }));
        }

        if (typeof inviteApi.revokeFriendInvites === "function") {
            unregister.push(registerCommand({
                name: "revoke-friend-invites",
                description: "Revoga todos os convites de amizade.",
                shouldHide: () => true,
                options: [],
                async execute(_args, ctx) {
                    try {
                        await inviteApi.revokeFriendInvites!();
                        reply(ctx.channel.id, "Todos os convites de amizade foram revogados.");
                    } catch (error) {
                        await fail(ctx.channel.id, error);
                    }
                }
            }));
        }
    },
    stop() {
        unregister.forEach(unregisterCommand => unregisterCommand());
        unregister = [];
    }
} satisfies PluginInstance;

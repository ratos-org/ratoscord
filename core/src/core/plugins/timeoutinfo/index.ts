import { registerCommand } from "@lib/api/commands";
import { ApplicationCommandOptionType } from "@lib/api/commands/types";
import { findByStoreName } from "@metro";
import { messageUtil } from "@metro/common";

import type { PluginInstance } from "@lib/addons/plugins/types";
import { formatRemaining } from "./time";

const guildMembers: any = findByStoreName("GuildMemberStore");
let unregister: (() => void) | undefined;

export default {
    start() {
        if (typeof guildMembers?.getMember !== "function") return;
        unregister = registerCommand({
            name: "timeoutinfo",
            description: "Mostra quanto tempo falta no timeout de um usuário mencionado.",
            shouldHide: () => true,
            options: [{ name: "user", description: "Usuário", type: ApplicationCommandOptionType.USER, required: true }],
            execute(args, ctx) {
                const value: any = args.find(arg => arg.name === "user")?.value;
                const userId = typeof value === "string" ? value : value?.id;
                if (!userId || !ctx.guild?.id) {
                    messageUtil.sendBotMessage(ctx.channel.id, "Use este comando em um servidor e mencione um usuário.");
                    return;
                }

                const member = guildMembers.getMember(ctx.guild.id, userId);
                const until = member?.communicationDisabledUntil ? new Date(member.communicationDisabledUntil).getTime() : 0;
                const remaining = formatRemaining(until);
                const content = remaining
                    ? `Tempo restante de timeout: **${remaining}**.`
                    : "Esse usuário não está com timeout ativo.";
                messageUtil.sendBotMessage(ctx.channel.id, content);
            }
        });
    },
    stop() {
        unregister?.();
        unregister = undefined;
    }
} satisfies PluginInstance;

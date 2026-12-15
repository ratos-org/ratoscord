import { registerCommand } from "@lib/api/commands";
import { ApplicationCommandOptionType } from "@lib/api/commands/types";
import { after } from "@lib/api/patcher";
import { findByFilePath } from "@metro";
import { clipboard, messageUtil } from "@metro/common";

import type { PluginInstance } from "@lib/addons/plugins/types";
import { appendCopyRow, findUserId } from "./menu";

const userMenuModule = findByFilePath("modules/user_profile/native/openUserContextMenuCommands.tsx", true);
let unregisterCommand: (() => void) | undefined;
let unpatchMenu: (() => boolean) | undefined;

function copyUserUrl(userId: string) {
    clipboard.setString(`<https://discord.com/users/${userId}>`);
}

export default {
    start() {
        unregisterCommand = registerCommand({
            name: "copyuserurl",
            description: "Copia a URL de um usuário mencionado.",
            shouldHide: () => true,
            options: [{
                name: "user",
                description: "Usuário",
                type: ApplicationCommandOptionType.USER,
                required: true
            }],
            execute(args, ctx) {
                const value = args.find(arg => arg.name === "user")?.value;
                const userId = findUserId(value) ?? (typeof value === "string" ? value : undefined);
                if (!userId || !/^\d{5,}$/.test(userId)) {
                    messageUtil.sendBotMessage(ctx.channel.id, "Mencione um usuário válido.");
                    return;
                }
                copyUserUrl(userId);
                messageUtil.sendBotMessage(ctx.channel.id, "URL copiada.");
            }
        });

        if (userMenuModule && typeof userMenuModule === "object") {
            unpatchMenu = after("default", userMenuModule, (args, ret) => {
                try {
                    const userId = findUserId(args);
                    if (!userId) return ret;
                    return appendCopyRow(ret, userId, copyUserUrl);
                } catch {
                    return ret;
                }
            });
        }
    },
    stop() {
        unregisterCommand?.();
        unregisterCommand = undefined;
        unpatchMenu?.();
        unpatchMenu = undefined;
    }
} satisfies PluginInstance;

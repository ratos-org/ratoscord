export interface PingSettings {
    channelToAffect: "both_dms" | "user_dm" | "group_dm";
    allowMentions: boolean;
    allowEveryone: boolean;
    ignoreUsers: string;
}

export interface PingMessage {
    id: string;
    channel_id: string;
    author?: { id?: string; };
    mentions?: Array<{ id?: string; }>;
    mention_everyone?: boolean;
}

export function shouldThrottle(
    message: PingMessage,
    settings: PingSettings,
    currentUserId: string | undefined,
    channelType: number | undefined,
    oldestUnreadId: string | undefined
): boolean {
    const ignored = (settings.ignoreUsers || "").split(",").map(id => id.trim()).filter(Boolean);
    if (message.author?.id && ignored.includes(message.author.id)) return false;

    const isUserDm = channelType === 1;
    const isGroupDm = channelType === 3;
    if (!isUserDm && !isGroupDm) return false;
    if (isUserDm && settings.channelToAffect === "group_dm") return false;
    if (isGroupDm && settings.channelToAffect === "user_dm") return false;

    if (settings.allowMentions && currentUserId && message.mentions?.some(mention => mention.id === currentUserId)) return false;
    if (settings.allowEveryone && message.mention_everyone) return false;

    return Boolean(oldestUnreadId && oldestUnreadId !== message.id);
}

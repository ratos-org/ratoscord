interface Invite {
    code: string;
    expires_at?: string | number | Date;
    max_uses?: number;
    uses?: number;
}

function expiresAt(value: Invite["expires_at"]): string {
    const date = value instanceof Date ? value : new Date(value ?? 0);
    const time = date.getTime();
    if (!Number.isFinite(time) || time <= 0) return "desconhecida";
    return `<t:${Math.floor(time / 1000)}:R>`;
}

export function formatInvite(invite: Invite): string {
    return `discord.gg/${invite.code} · Expira: ${expiresAt(invite.expires_at)} · Máx. usos: \`${invite.max_uses ?? 0}\``;
}

export function formatInviteList(invites: Invite[]): string {
    if (!invites.length) return "Você não tem convites de amizade ativos.";
    return invites.map(invite =>
        `_discord.gg/${invite.code}_ · Expira: ${expiresAt(invite.expires_at)} · Usos: \`${invite.uses ?? 0}/${invite.max_uses ?? 0}\``
    ).join("\n");
}

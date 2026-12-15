export function formatRemaining(until: number, now = Date.now()): string | null {
    const remaining = until - now;
    if (!Number.isFinite(remaining) || remaining <= 0) return null;

    const totalSeconds = Math.floor(remaining / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor(totalSeconds % 86400 / 3600);
    const minutes = Math.floor(totalSeconds % 3600 / 60);

    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${totalSeconds % 60}s`;
    return `${Math.max(1, totalSeconds)}s`;
}

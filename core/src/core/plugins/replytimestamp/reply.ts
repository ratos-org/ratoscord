export function findTimestamp(value: unknown, seen = new WeakSet<object>()): Date | undefined {
    if (!value || typeof value !== "object") return undefined;
    if (seen.has(value)) return undefined;
    seen.add(value);

    const record = value as Record<string, any>;
    for (const key of ["timestamp", "referenced_message", "referencedMessage", "message", "props", "baseMessage"]) {
        const candidate = record[key];
        if (typeof candidate === "string" || candidate instanceof Date || typeof candidate === "number") {
            const date = new Date(candidate);
            if (!Number.isNaN(date.getTime())) return date;
        }
        const found = findTimestamp(candidate, seen);
        if (found) return found;
    }

    if (Array.isArray(value)) {
        for (const item of value) {
            const found = findTimestamp(item, seen);
            if (found) return found;
        }
    }

    return undefined;
}

export function formatReplyTimestamp(reference: Date, base: Date): string {
    const sameDay = reference.toDateString() === base.toDateString();
    const pad = (value: number) => String(value).padStart(2, "0");
    return sameDay
        ? `${pad(reference.getHours())}:${pad(reference.getMinutes())}`
        : `${pad(reference.getDate())}/${pad(reference.getMonth() + 1)}`;
}

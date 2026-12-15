export function findUserId(value: unknown, seen = new WeakSet<object>()): string | undefined {
    if (!value || typeof value !== "object") return undefined;
    if (seen.has(value)) return undefined;
    seen.add(value);

    const record = value as Record<string, any>;
    if (typeof record.id === "string" && /^\d{5,}$/.test(record.id)) return record.id;
    if (typeof record.userId === "string" && /^\d{5,}$/.test(record.userId)) return record.userId;

    for (const key of ["user", "targetUser", "props", "route", "params", "data"]) {
        const found = findUserId(record[key], seen);
        if (found) return found;
    }

    if (Array.isArray(value)) {
        for (const item of value) {
            const found = findUserId(item, seen);
            if (found) return found;
        }
    }

    return undefined;
}

export function appendCopyRow(ret: any, userId: string, copy: (text: string) => void): any {
    if (!userId || !ret) return ret;

    const row = {
        id: "ratoscord-copy-user-url",
        label: "Copiar URL do usuário",
        onPress: () => copy(`<https://discord.com/users/${userId}>`),
    };

    const children = ret?.props?.children;
    if (Array.isArray(children) && !children.some((child: any) => child?.id === row.id)) {
        children.push(row);
        return ret;
    }

    if (Array.isArray(ret?.rows) && !ret.rows.some((item: any) => item?.id === row.id)) {
        ret.rows.push(row);
        return ret;
    }

    if (Array.isArray(ret) && !ret.some((item: any) => item?.id === row.id)) {
        ret.push(row);
        return ret;
    }

    return ret;
}

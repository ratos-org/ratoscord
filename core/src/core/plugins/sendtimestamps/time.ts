const FORMATS = ["R", "t", "T", "d", "s", "S", "D", "f", "F"] as const;
export type TimestampFormat = typeof FORMATS[number];

export function timestamp(seconds: number, format: TimestampFormat = "f"): string {
    return `<t:${Math.floor(seconds)}:${format}>`;
}

export function parseTime(input: string, now = Date.now()): string {
    const clean = input.slice(1, -1).replace(/(\d)(AM|PM)$/i, "$1 $2");
    const today = new Date(now);
    const date = new Date(`${today.toDateString()} ${clean}`);
    if (Number.isNaN(date.getTime())) return input;
    if (now > date.getTime()) date.setDate(date.getDate() + 1);
    return timestamp(date.getTime() / 1000, "t");
}

export function replaceTimes(content: string, now = Date.now()): string {
    return content.replace(/`\d{1,2}:\d{2} ?(?:AM|PM)?`/gi, match => parseTime(match, now));
}

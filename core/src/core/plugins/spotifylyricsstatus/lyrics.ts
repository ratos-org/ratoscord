import { GITHUB } from "@lib/utils/constants";

export interface SyncedLine {
    time: number;
    text: string;
}

interface TrackMetadata {
    id: string;
    title: string;
    artist: string;
    album?: string;
    duration?: number;
}

interface Lyrics {
    lines: SyncedLine[];
    plain?: string;
}

const cache = new Map<string, Lyrics>();
let retryAt = 0;

export function parseLrc(lrc: string): SyncedLine[] {
    const lines: SyncedLine[] = [];
    for (const row of lrc.split(/\r?\n/)) {
        const tags = row.match(/^(\[\d+:\d{2}(?:\.\d{1,3})?\])+/)?.[0];
        if (!tags) continue;
        const text = row.slice(tags.length).trim();
        for (const [, minutes, seconds] of tags.matchAll(/\[(\d+):(\d{2}(?:\.\d{1,3})?)\]/g)) {
            if (Number(seconds) >= 60) continue;
            lines.push({ time: Math.round((Number(minutes) * 60 + Number(seconds)) * 1000), text: text === "♪" ? "" : text });
        }
    }
    return lines.sort((a, b) => a.time - b.time);
}

export function findLineIndex(lines: SyncedLine[], position: number): number {
    let low = 0;
    let high = lines.length;
    while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (lines[middle].time <= position) low = middle + 1;
        else high = middle;
    }
    return low - 1;
}

export async function getLyrics(track: TrackMetadata, signal: AbortSignal): Promise<Lyrics | undefined> {
    const cached = cache.get(track.id);
    if (cached) return cached;
    if (!track.title || !track.artist || Date.now() < retryAt) return;

    const query = new URLSearchParams({ track_name: track.title, artist_name: track.artist });
    if (track.album) query.set("album_name", track.album);
    if (track.duration && track.duration <= 3600) query.set("duration", String(track.duration));

    const response = await fetch(`https://lrclib.net/api/get?${query}`, {
        signal,
        headers: { "X-User-Agent": `Ratoscord/2.0 (${GITHUB}/ratoscord)`, Accept: "application/json" }
    });
    if (response.status === 429 || response.status === 503) {
        const delay = response.headers.get("Retry-After") ?? "";
        const milliseconds = /^\d+$/.test(delay) ? Number(delay) * 1000 : Date.parse(delay) - Date.now();
        retryAt = Date.now() + Math.max(1000, milliseconds || 60000) + Math.random() * 1000;
    }
    if (!response.ok && response.status !== 404) return;

    const data = response.ok ? await response.json() : null;
    const lyrics: Lyrics = {
        lines: typeof data?.syncedLyrics === "string" ? parseLrc(data.syncedLyrics) : [],
        plain: typeof data?.plainLyrics === "string"
            ? data.plainLyrics.split(/\r?\n/).map((line: string) => line.trim()).find(Boolean)
            : undefined
    };
    if (cache.size >= 24) cache.delete(cache.keys().next().value!);
    cache.set(track.id, lyrics);
    return lyrics;
}

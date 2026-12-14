import { before } from "@lib/api/patcher";
import { findByProps } from "@metro";

import type { PluginInstance } from "@lib/addons/plugins/types";

const MessageActions = findByProps("sendMessage", "editMessage");

const EXACT = new Set([
    "fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid", "yclid", "twclid",
    "igshid", "igsh", "mc_eid", "mc_cid", "_openstat", "vero_id", "vero_conv",
    "oly_enc_id", "oly_anon_id", "ref_src", "ref_url", "s_kwcid", "icid",
    "__twitter_impression", "_hsenc", "_hsmi", "spm", "scm"
]);

function isTracking(key: string): boolean {
    const k = key.toLowerCase();
    return EXACT.has(k) || k.startsWith("utm_") || k.startsWith("hsa_") || k.startsWith("pk_") || k.startsWith("mtm_");
}

function cleanUrl(u: string): string {
    const hashIdx = u.indexOf("#");
    const hash = hashIdx >= 0 ? u.slice(hashIdx) : "";
    const noHash = hashIdx >= 0 ? u.slice(0, hashIdx) : u;

    const qIdx = noHash.indexOf("?");
    if (qIdx < 0) return u;

    const params = noHash.slice(qIdx + 1).split("&");
    const keys = params.map(param => {
        const key = param.split("=", 1)[0];
        try {
            return decodeURIComponent(key).toLowerCase();
        } catch {
            return key.toLowerCase();
        }
    });
    if (keys.some(key => key === "signature" || key === "sig" || key === "x-amz-signature" || key === "x-goog-signature")) return u;
    const kept = params.filter((_param, index) => !isTracking(keys[index]));
    if (kept.length === params.length) return u;
    return noHash.slice(0, qIdx) + (kept.some(Boolean) ? "?" + kept.join("&") : "") + hash;
}

function clean(text: string): string {
    return text.includes("?") ? text.replace(/https?:\/\/[^\s<>]*[^\s<>.,:;"')|\]]/gi, cleanUrl) : text;
}

let unpatchSend: (() => boolean) | undefined;
let unpatchEdit: (() => boolean) | undefined;

export default {
    start() {
        unpatchSend = before("sendMessage", MessageActions, (args: any[]) => {
            const msg = args[1];
            if (msg && typeof msg.content === "string") {
                msg.content = clean(msg.content);
            }
        });
        unpatchEdit = before("editMessage", MessageActions, (args: any[]) => {
            const msg = args[2];
            if (msg && typeof msg.content === "string") {
                msg.content = clean(msg.content);
            }
        });
    },
    stop() {
        unpatchSend?.();
        unpatchEdit?.();
        unpatchSend = unpatchEdit = undefined;
    }
} satisfies PluginInstance;

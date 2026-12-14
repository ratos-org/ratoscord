import { after } from "@lib/api/patcher";
import { findByStoreName } from "@metro";

import type { PluginInstance } from "@lib/addons/plugins/types";

const UserProfileStore = findByStoreName("UserProfileStore");
const cache = new WeakMap<any, any>();

function strip(profile: any): any {
    if (!profile) return profile;
    if (profile.themeColors == null && profile.accentColor == null && !profile.profileEffectId) return profile;

    const cached = cache.get(profile);
    if (cached) return cached;

    const clone = {
        ...profile,
        themeColors: null,
        accentColor: null,
        profileEffectId: null,
        profileEffectExpiresAt: null
    };
    cache.set(profile, clone);
    return clone;
}

let unpatch: (() => boolean) | null = null;

export default {
    start() {
        if (!UserProfileStore?.getUserProfile) return;
        unpatch = after("getUserProfile", UserProfileStore, (_args: unknown[], ret: any) => strip(ret));
    },
    stop() {
        unpatch?.();
        unpatch = null;
    }
} satisfies PluginInstance;

import { getCurrentTheme, selectTheme, themes } from "@lib/addons/themes";
import { isThemeSupported } from "@lib/api/native/loader";
import { BundleUpdaterManager } from "@lib/api/native/modules";
import { settings } from "@lib/api/settings";

export function isSafeMode() {
    return settings.safeMode?.enabled === true;
}

export async function toggleSafeMode({
    to = !isSafeMode(),
    reload = true
} = {}) {
    const state = settings.safeMode ??= { enabled: to };
    state.enabled = to;
    if (isThemeSupported()) {
        if (to) {
            state.currentThemeId = getCurrentTheme()?.id;
            await selectTheme(null);
        } else if (state.currentThemeId) {
            await selectTheme(themes[state.currentThemeId] ?? null);
            delete state.currentThemeId;
        }
    }
    if (reload) setTimeout(() => BundleUpdaterManager.reload(), 500);
}

import { patchAuthAppearance } from "@core/ui/auth";
import { logger } from "@lib/utils/logger";

import { AUTH_THEME, AUTH_THEME_BASE } from "./authPalette";
import patchChatBackground from "./patches/background";
import patchDefinitionAndResolver from "./patches/resolver";
import patchStorage from "./patches/storage";
import { ColorManifest } from "./types";
import { registerThemeTokens, updateBunnyColor } from "./updater";

/** @internal */
export default function initColors(manifest: ColorManifest | null) {
    const patches = [
        patchStorage(),
        patchDefinitionAndResolver(),
        patchChatBackground()
    ];

    try {
        registerThemeTokens(AUTH_THEME, AUTH_THEME_BASE);
        patches.push(patchAuthAppearance());
    } catch (error) {
        logger.warn("Could not apply the Ratoscord auth appearance", error);
    }

    if (manifest) updateBunnyColor(manifest, { update: false });

    return () => patches.forEach(p => p());
}

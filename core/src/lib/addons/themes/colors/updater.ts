import { settings } from "@lib/api/settings";
import { findByProps, findByPropsLazy, findByStoreNameLazy } from "@metro";

import { parseColorManifest } from "./parser";
import { ColorManifest, InternalColorDefinition } from "./types";

const tokenRef = findByProps("SemanticColor");
const origRawColor = { ...tokenRef.RawColor };
const AppearanceManager = findByPropsLazy("updateTheme");
const ThemeStore = findByStoreNameLazy("ThemeStore");
const FormDivider = findByPropsLazy("DIVIDER_COLORS");

let _inc = 1;

interface InternalColorRef {
    key: `bn-theme-${string}`;
    current: InternalColorDefinition | null;
    readonly origRaw: Record<string, string>;
    lastSetDiscordTheme: string;
}

/** @internal */
export const _colorRef: InternalColorRef = {
    current: null,
    key: `bn-theme-${_inc}`,
    origRaw: origRawColor,
    lastSetDiscordTheme: "darker"
};

export function registerThemeTokens(key: string, reference: string) {
    tokenRef.Theme[key.toUpperCase()] = key;
    FormDivider.DIVIDER_COLORS[key] = FormDivider.DIVIDER_COLORS[reference];
    for (const shadow of Object.values(tokenRef.Shadow) as Record<string, unknown>[]) {
        shadow[key] = shadow[reference];
    }
    for (const semantic of Object.values(tokenRef.SemanticColor) as Record<string, unknown>[]) {
        const original = semantic[reference];
        if (original && typeof original === "object") semantic[key] = { ...original };
    }
}

export function updateBunnyColor(colorManifest: ColorManifest | null, { update = true }) {
    if (settings.safeMode?.enabled) return;

    const internalDef = colorManifest ? parseColorManifest(colorManifest) : null;
    const ref = Object.assign(_colorRef, {
        current: internalDef,
        key: `bn-theme-${++_inc}`,
        lastSetDiscordTheme: !ThemeStore.theme.startsWith("bn-theme-")
            ? ThemeStore.theme
            : _colorRef.lastSetDiscordTheme
    });

    if (internalDef != null) registerThemeTokens(ref.key, internalDef.reference);

    if (update) {
        AppearanceManager.setShouldSyncAppearanceSettings(false);
        AppearanceManager.updateTheme(internalDef != null ? ref.key : ref.lastSetDiscordTheme);
    }
}


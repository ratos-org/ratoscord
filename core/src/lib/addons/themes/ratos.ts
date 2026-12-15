import { RATOS_AUTHOR } from "@lib/utils/constants";

import { VendettaThemeManifest } from "./colors/types";

export const RATOS_THEME_ID = "ratoscord:theme";

const ground = ["#050506", "#FFFFFF"];
const surface = ["#101210", "#F5FAF7"];
const raised = ["#1A1D1B", "#E6F2EB"];
const text = ["#F5FFF9", "#0A211A"];
const textMuted = ["#ABBBB3", "#4C6259"];
const accent = ["#18C46C", "#00654D"];
const onAccent = ["#050506", "#FFFFFF"];

export const ratosTheme: VendettaThemeManifest = {
    spec: 2,
    name: "R-TOS",
    description: "Paleta esmeralda R-TOS, com superfícies neutras e sem plano de fundo animado.",
    authors: [RATOS_AUTHOR],
    semanticColors: {
        BACKGROUND_PRIMARY: ground,
        BACKGROUND_SECONDARY: surface,
        BACKGROUND_TERTIARY: raised,
        BG_BASE_PRIMARY: ground,
        BG_BASE_SECONDARY: surface,
        BG_BASE_TERTIARY: raised,
        CARD_PRIMARY_BG: surface,
        CARD_SECONDARY_BG: raised,
        TEXT_NORMAL: text,
        TEXT_DEFAULT: text,
        TEXT_MUTED: textMuted,
        TEXT_SECONDARY: textMuted,
        TEXT_BRAND: accent,
        TEXT_LINK: accent,
        INTERACTIVE_ACTIVE: text,
        INTERACTIVE_NORMAL: textMuted,
        BUTTON_BRAND_BACKGROUND: accent,
        BUTTON_BRAND_TEXT: onAccent,
        CONTROL_BRAND_FOREGROUND: onAccent
    }
};

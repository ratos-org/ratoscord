import RatosIcon from "@assets/icons/ratos.png";
import { after } from "@lib/api/patcher";
import { DISCORD_SERVER, RATOS_AUTHOR } from "@lib/utils/constants";
import { findByName, findByProps } from "@metro";
import { Linking } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";

const badgeId = "ratoscord-maintainer";
const badge = { id: badgeId, description: "Mantenedor da R-TOS", icon: "_" };
const badgeProps = {
    source: { uri: RatosIcon },
    label: badge.description,
    onPress: () => Linking.openURL(DISCORD_SERVER)
};
let unpatch: Array<() => boolean> = [];

export default {
    start() {
        const useBadges = findByName("useBadges", false);
        const runtime = findByProps("jsx", "jsxs");
        if (!useBadges || !runtime) throw new Error("Insígnias indisponíveis nesta versão do Discord.");

        const decorate = (_args: unknown[], element: any) => {
            if (element?.props?.id !== badgeId) return;
            return { ...element, props: { ...element.props, ...badgeProps } };
        };
        unpatch.push(after("jsx", runtime, decorate));
        unpatch.push(after("jsxs", runtime, decorate));
        unpatch.push(after("default", useBadges, ([user], badges) => {
            if (user?.userId === RATOS_AUTHOR.id && Array.isArray(badges)) return [badge, ...badges];
        }));
    },
    stop() {
        for (const dispose of unpatch.splice(0)) dispose();
    }
} satisfies PluginInstance;

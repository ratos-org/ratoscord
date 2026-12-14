import { after, instead } from "@lib/api/patcher";
import { awaitStorage, createStorage, useObservable } from "@lib/api/storage";
import { findByProps } from "@metro";
import { TableRow, TableRowGroup, Text as MText } from "@metro/common/components";
import { ScrollView } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";

const PLATFORMS: Record<string, { label: string; sub: string; browser: string }> = {
    desktop: { label: "Desktop", sub: "Discord Client", browser: "Discord Client" },
    web: { label: "Navegador (Web)", sub: "Discord Web", browser: "Discord Web" },
    android: { label: "Android", sub: "Discord Android", browser: "Discord Android" },
    ios: { label: "iOS (iPhone)", sub: "Discord iOS", browser: "Discord iOS" },
    xbox: { label: "Xbox", sub: "Discord Embedded (console)", browser: "Discord Embedded" },
    playstation: { label: "PlayStation", sub: "Discord Embedded (console)", browser: "Discord Embedded" },
    vr: { label: "VR", sub: "Discord VR", browser: "Discord VR" }
};

const PLATFORM_ORDER = ["desktop", "web", "android", "ios", "xbox", "playstation", "vr"];

interface SpooferSettings {
    platform: string;
}
const storage = createStorage<SpooferSettings>("plugins/ratoscord.platformspoofer/settings.json", {
    dflt: { platform: "desktop" }
});

function spoof(real: any): any {
    if (!real) return real;
    const cfg = PLATFORMS[storage.platform] ?? PLATFORMS.desktop;
    return { ...real, browser: cfg.browser };
}

function spoofBase64(realB64: string): string {
    const real = JSON.parse(decodeURIComponent(escape(atob(realB64))));
    const json = JSON.stringify(spoof(real));
    return btoa(unescape(encodeURIComponent(json)));
}

let unpatchers: Array<() => boolean> = [];

function SettingsComponent() {
    useObservable([storage]);
    return (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 16, gap: 16 }}>
            <MText variant="text-md/normal" color="text-muted" style={{ paddingHorizontal: 16 }}>
                Faz a sua conta aparecer em outra plataforma — muda o ícone (celular / computador / web / console)
                que aparece do lado do seu nome para todo mundo. Depois de trocar, feche o Discord por completo
                (force stop) e reabra para aplicar — uma reconexão rápida não basta.
            </MText>
            <MText variant="text-sm/medium" style={{ paddingHorizontal: 16, color: "#f0b232" }}>
                ⚠️ Não dá pra garantir que isso não gere aviso/ban na sua conta. Use por sua conta e risco.
            </MText>
            <TableRowGroup title="Aparecer como">
                {PLATFORM_ORDER.map(key => {
                    const p = PLATFORMS[key];
                    return (
                        <TableRow
                            key={key}
                            label={p.label}
                            subLabel={p.sub}
                            trailing={
                                storage.platform === key ? (
                                    <MText variant="text-md/semibold" color="text-brand">
                                        ✓
                                    </MText>
                                ) : undefined
                            }
                            onPress={() => {
                                storage.platform = key;
                            }}
                        />
                    );
                })}
            </TableRowGroup>
        </ScrollView>
    );
}

export default {
    ready: awaitStorage(storage),
    SettingsComponent,
    start() {
        const SuperProps = findByProps("getSuperProperties");
        if (SuperProps?.getSuperProperties) {
            unpatchers.push(after("getSuperProperties", SuperProps, (_args, ret) => spoof(ret)));
        }
        if (typeof SuperProps?.getSuperPropertiesBase64 === "function") {
            unpatchers.push(
                instead("getSuperPropertiesBase64", SuperProps, (args: any[], orig: any) => {
                    const realB64 = orig(...args);
                    try {
                        return spoofBase64(realB64);
                    } catch {
                        return realB64;
                    }
                })
            );
        }
    },
    stop() {
        unpatchers.forEach(u => u?.());
        unpatchers = [];
    }
} satisfies PluginInstance;

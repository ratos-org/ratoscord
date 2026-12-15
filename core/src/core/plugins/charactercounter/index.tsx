import { after } from "@lib/api/patcher";
import { awaitStorage, createStorage, useObservable } from "@lib/api/storage";
import { findInReactTree } from "@lib/utils";
import { findByProps, findByStoreName } from "@metro";
import { TableRowGroup, TableSwitchRow, Text } from "@metro/common/components";
import { ScrollView } from "react-native";

import type { PluginInstance } from "@lib/addons/plugins/types";

interface TextState {
    value: string;
}

interface CounterSettings {
    colorEffects: boolean;
}

const textState = createStorage<TextState>("plugins/ratoscord.charactercounter/text.json", { dflt: { value: "" } });
const settings = createStorage<CounterSettings>("plugins/ratoscord.charactercounter/settings.json", { dflt: { colorEffects: true } });

const chatInputModule: any = findByProps("ChatInput");
const userStore: any = findByStoreName("UserStore");
const ChatInput = chatInputModule?.ChatInput;
const COUNTER_KEY = "ratoscord-charcounter";
let unpatch: (() => boolean) | undefined;

function counterColor(percentage: number): "TEXT_MUTED" | "TEXT_NORMAL" | "TEXT_WARNING" | "TEXT_DANGER" {
    if (!settings.colorEffects) return "TEXT_NORMAL";
    if (percentage < 50) return "TEXT_MUTED";
    if (percentage < 75) return "TEXT_NORMAL";
    if (percentage < 90) return "TEXT_WARNING";
    return "TEXT_DANGER";
}

function Counter() {
    useObservable([textState, settings]);
    const value = String(textState.value ?? "");
    if (!value.length) return null;

    const max = userStore?.getCurrentUser?.()?.premiumType === 2 ? 4000 : 2000;
    return (
        <Text variant="text-xs/semibold" color={counterColor(value.length / max * 100)}>
            {value.length}/{max}
        </Text>
    );
}

function SettingsComponent() {
    useObservable([settings]);
    return (
        <ScrollView contentContainerStyle={{ padding: 16 }}>
            <TableRowGroup title="Contador de caracteres">
                <TableSwitchRow
                    label="Cores por limite"
                    subLabel="Muda a cor conforme a mensagem se aproxima do limite."
                    value={settings.colorEffects}
                    onValueChange={value => { settings.colorEffects = value; }}
                />
            </TableRowGroup>
        </ScrollView>
    );
}

function inject(ret: any) {
    try {
        const input = findInReactTree(ret?.props?.children, (node: any) => node?.type?.name === "ChatInput")?.props;
        if (!input?.onChangeText) return;

        after("onChangeText", input, (args: any[]) => {
            textState.value = String(args?.[0] ?? "");
        }, true);

        const wrapper = findInReactTree(ret?.props?.children, (node: any) =>
            node?.type?.displayName === "View" && Array.isArray(node?.props?.children)
        );
        if (!wrapper?.props?.children) return;

        const children = wrapper.props.children as any[];
        if (children.some(child => child?.key === COUNTER_KEY)) return;
        children.unshift(<Counter key={COUNTER_KEY} />);
    } catch { }
}

export default {
    ready: Promise.all([awaitStorage(textState), awaitStorage(settings)]),
    SettingsComponent,
    start() {
        if (typeof ChatInput?.prototype?.render !== "function") return;
        unpatch = after("render", ChatInput.prototype, (_args, ret) => inject(ret));
    },
    stop() {
        unpatch?.();
        unpatch = undefined;
        textState.value = "";
    }
} satisfies PluginInstance;

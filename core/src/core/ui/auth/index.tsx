import RatosLight from "@assets/icons/R-TOS-mono-claro.png";
import RatosDark from "@assets/icons/R-TOS-mono-escuro.png";
import { isSafeMode } from "@core/debug/safeMode";
import { AUTH_BUTTON_RADIUS, AUTH_THEME, authPalette } from "@lib/addons/themes/colors/authPalette";
import { deleteJsxCreate, onJsxCreate } from "@lib/api/react/jsx";
import { findByPropsLazy } from "@metro";
import { cloneElement, createContext, createElement, useContext } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";

const appearance = findByPropsLazy("ThemeContextProvider");
const AuthScope = createContext(false);
const routes = ["Welcome", "Login", "RegisterIdentity", "RegisterDisplayName", "RegisterAccountInformation", "RegisterAgeGate"];

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: authPalette.background },
    signature: { alignSelf: "center", width: 44, height: 44, marginBottom: 10 },
    backdrop: { position: "absolute", top: 28, right: 0, width: 244, height: 244, opacity: 0.7 },
    backdropImage: { width: "100%", height: "100%" },
    button: { borderRadius: AUTH_BUTTON_RADIUS, overflow: "hidden" },
    welcome: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 24, paddingVertical: 16 },
    artwork: { width: 192, height: 192, maxWidth: "100%" },
    title: { color: authPalette.text, fontSize: 30, fontWeight: "800", textAlign: "center" },
    subtitle: { color: authPalette.muted, fontSize: 15, textAlign: "center", marginTop: 8 },
});

interface OriginalElement {
    element: JSX.Element;
}

function AuthFrame({ element }: OriginalElement) {
    if (isSafeMode()) return element;

    let Provider;
    try {
        Provider = appearance.ThemeContextProvider;
    } catch {
        return element;
    }
    if (typeof Provider !== "function") return element;

    return (
        <AuthScope.Provider value>
            {createElement(Provider, { theme: AUTH_THEME },
                <View style={styles.screen}>{element}</View>
            )}
        </AuthScope.Provider>
    );
}

function AuthThemeProvider({ element }: OriginalElement) {
    return useContext(AuthScope) ? cloneElement(element, { theme: AUTH_THEME }) : element;
}

function AuthHeader({ element }: OriginalElement) {
    if (!useContext(AuthScope)) return element;
    return (
        <>
            <Image source={{ uri: RatosLight }} style={styles.signature} resizeMode="contain" accessible={false} />
            {element}
        </>
    );
}

function AuthBackdrop({ element }: OriginalElement) {
    if (!useContext(AuthScope)) return element;
    return (
        <View style={styles.backdrop} pointerEvents="none" importantForAccessibility="no-hide-descendants">
            <Image source={{ uri: RatosDark }} style={styles.backdropImage} resizeMode="contain" accessible={false} />
        </View>
    );
}

function AuthButton({ element }: OriginalElement) {
    if (!useContext(AuthScope)) return element;
    return cloneElement(element, { style: [element.props.style, styles.button] });
}

function WelcomeCenterpiece({ element }: OriginalElement) {
    const enabled = useContext(AuthScope);
    const { invite, guildTemplate, inlineButtons } = element.props;
    if (!enabled || invite || guildTemplate) return element;

    return (
        <ScrollView alwaysBounceVertical={false} contentContainerStyle={styles.welcome}>
            <Image source={{ uri: RatosLight }} style={styles.artwork} resizeMode="contain" accessible={false} />
            <Text accessibilityRole="header" style={styles.title}>Ratoscord</Text>
            <Text style={styles.subtitle}>Entre com sua conta do Discord ou crie uma nova.</Text>
            {inlineButtons}
        </ScrollView>
    );
}

export function patchAuthAppearance() {
    const decorate = (Wrapper: React.ComponentType<OriginalElement>) =>
        (_component: unknown, element: JSX.Element) => createElement(Wrapper, { key: element.key, element });

    const decorateScreen = decorate(AuthFrame);
    const patches = [
        ...routes.map(route => [route, decorateScreen] as const),
        ["ThemeContextProvider", decorate(AuthThemeProvider)],
        ["AuthHeader", decorate(AuthHeader)],
        ["AuthBackgroundArt", decorate(AuthBackdrop)],
        ["BasicButtonPill", decorate(AuthButton)],
        ["ButtonBase", decorate(AuthButton)],
        ["Centerpiece", decorate(WelcomeCenterpiece)],
    ] as const;

    for (const [name, callback] of patches) onJsxCreate(name, callback);
    return () => {
        for (const [name, callback] of patches) deleteJsxCreate(name, callback);
    };
}

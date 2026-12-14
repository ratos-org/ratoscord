import { isSafeMode } from "@core/debug/safeMode";
import { corePlugins } from "@core/plugins";
import { awaitStorage as awaitSettingsStorage } from "@core/vendetta/storage";
import { fileExists, readFile, removeFile, writeFile } from "@lib/api/native/fs";
import { settings } from "@lib/api/settings";
import { awaitStorage, createStorage, getPreloadedStorage, preloadStorageIfExists, purgeStorage, updateStorage } from "@lib/api/storage";
import { safeFetch } from "@lib/utils";
import { OFFICIAL_PLUGINS_REPO_URL, RATOS_PLUGIN_PREFIX } from "@lib/utils/constants";
import { semver } from "@metro/common";

import { createBunnyPluginApi } from "./api";
import * as t from "./types";

type PluginInstantiator = (
    bunny: t.BunnyPluginObject,
    definePlugin?: (p: t.PluginInstance) => t.PluginInstanceInternal
) => t.PluginInstanceInternal;

const corePluginsById = new Map(corePlugins.map(entry => [entry.manifest.id, entry]));
const legacyPrefix = "pixelcord.";
const replacedPlugins = new Set(["ratoscord.badges", "ratoscord.hidebadges", "ratoscord.moreconnections"]);
const startingPlugins = new Map<string, Promise<void>>();
const cancelledStarts = new Set<string>();

export const registeredPlugins = new Map<string, t.BunnyPluginManifest>();
export const pluginInstances = new Map<string, t.PluginInstanceInternal>();
export const apiObjects = new Map<string, ReturnType<typeof createBunnyPluginApi>>();

export const pluginRepositories = createStorage<t.PluginRepoStorage>("plugins/repositories.json");
export const pluginSettings = createStorage<t.PluginSettingsStorage>("plugins/settings.json");

const _fetch = (repoUrl: string, path: string) => safeFetch(new URL(path, repoUrl), { cache: "no-store" });
const fetchJS = (repoUrl: string, path: string) => _fetch(repoUrl, path).then(r => r.text());
const fetchJSON = (repoUrl: string, path: string) => _fetch(repoUrl, path).then(r => r.json());

function assert<T>(condition: T, id: string, attempt: string): asserts condition {
    if (!condition) throw new Error(`[${id}] Attempted to ${attempt}`);
}

/**
 * Checks if a version is newer than the other. However, this comes with an additional logic,
 * where if the version are equal, one with prerelease "tag" will be considered "newer"
 * @internal
 * @returns Whether the version is newer
 */
export function isGreaterVersion(v1: string, v2: string) {
    if (semver.gt(v1, v2)) return true;
    const coerced = semver.coerce(v1);
    if (coerced == null) return false;
    return semver.prerelease(v1)?.includes("dev") && semver.eq(coerced, v2);
}

function isExternalPlugin(manifest: t.BunnyPluginManifest): manifest is t.BunnyPluginManifestInternal {
    return "parentRepository" in manifest;
}

export function isCorePlugin(id: string) {
    return corePluginsById.has(id);
}

export function getPluginSettingsComponent(id: string): React.ComponentType<any> | null {
    const instance = pluginInstances.get(id);
    if (!instance) return null;

    if (instance.SettingsComponent) return instance.SettingsComponent;
    return null;
}

export function isPluginInstalled(id: string) {
    return pluginSettings[id] != null;
}

export function isPluginEnabled(id: string) {
    return Boolean(pluginSettings[id]?.enabled);
}

export async function updateAndWritePlugin(repoUrl: string, id: string, fetchScript: boolean) {
    const manifest: t.BunnyPluginManifestInternal = await fetchJSON(repoUrl, `builds/${id}/manifest.json`);

    // @ts-expect-error - Setting a readonly property
    manifest.parentRepository = repoUrl;

    if (fetchScript) {
        // @ts-expect-error - Setting a readonly property
        manifest.jsPath = `plugins/scripts/${id}.js`;

        const js: string = await fetchJS(repoUrl, `builds/${id}/index.js`);
        await writeFile(manifest.jsPath, js);
    }

    await updateStorage(`plugins/manifests/${id}.json`, manifest);

    if (registeredPlugins.has(id)) {
        const existingManifest = registeredPlugins.get(id)!;
        return Object.assign(existingManifest, manifest);
    }

    return manifest;
}

export async function refreshPlugin(id: string, repoUrl?: string) {
    let manifest = registeredPlugins.get(id);

    assert(manifest, id, "refresh a non-registered plugin");
    assert(pluginInstances.get(id), id, "refresh a non-started plugin");

    stopPlugin(id);

    if (isExternalPlugin(manifest)) {
        manifest = await updateAndWritePlugin(repoUrl ?? manifest.parentRepository, id, true);
    }

    registeredPlugins.delete(id);
    registeredPlugins.set(id, manifest);

    await startPlugin(id);
}

export async function updateRepository(repoUrl: string) {
    const repo: t.PluginRepo = await fetchJSON(repoUrl, "repo.json");
    const storedRepo = pluginRepositories[repoUrl];
    const pluginIds = Object.keys(repo).filter(id => !id.startsWith("$"));
    for (const id of pluginIds) {
        if (isCorePlugin(id) || id.startsWith(legacyPrefix)) {
            throw new Error(`Plugin ID reservado: ${id}`);
        }
    }

    let updated = false;

    if (!storedRepo) {
        updated = true;
        pluginRepositories[repoUrl] = repo;
    } else {
        for (const plugin in storedRepo) if (!repo[plugin]) {
            delete storedRepo[plugin];
        }
    }

    await Promise.all(pluginIds.map(async pluginId => {
        if (!storedRepo || !storedRepo[pluginId] || repo[pluginId].alwaysFetch || isGreaterVersion(repo[pluginId].version, storedRepo[pluginId].version)) {
            updated = true;
            pluginRepositories[repoUrl][pluginId] = repo[pluginId];
            await updateAndWritePlugin(repoUrl, pluginId, Boolean(storedRepo && pluginSettings[pluginId]));
        } else {
            const manifest = await preloadStorageIfExists(`plugins/manifests/${pluginId}.json`);
            if (!manifest) { // File does not exist, so do refetch and stuff
                await updateAndWritePlugin(repoUrl, pluginId, Boolean(storedRepo && pluginSettings[pluginId]));
            }
        }
    }));

    for (const id of pluginIds) {
        const manifest = getPreloadedStorage<t.BunnyPluginManifest>(`plugins/manifests/${id}.json`);
        if (manifest === undefined) continue;  

        const existing = registeredPlugins.get(id);

        if (existing && !isGreaterVersion(manifest.version, existing.version)) {
            continue;
        }

        registeredPlugins.set(id, manifest);
    }

    return updated;
}

export async function deleteRepository(repoUrl: string) {
    assert(repoUrl !== OFFICIAL_PLUGINS_REPO_URL, repoUrl, "delete the official repository");
    assert(pluginRepositories[repoUrl], repoUrl, "delete a non-registered repository");

    const promQueues = [] as Promise<unknown>[];

    for (const [id, manifest] of registeredPlugins) {
        if (!isExternalPlugin(manifest) || manifest.parentRepository !== repoUrl) continue;

        if (isPluginInstalled(id)) {
            promQueues.push(uninstallPlugin(id));
        }

        promQueues.push(purgeStorage(`plugins/manifests/${id}.json`));
        registeredPlugins.delete(id);
    }

    delete pluginRepositories[repoUrl];
    await Promise.all(promQueues);
    updateAllRepository();
}

export async function enablePlugin(id: string, start: boolean) {
    assert(isPluginInstalled(id), id, "enable a non-installed plugin");

    if (start) await startPlugin(id);
    else pluginSettings[id]!.enabled = true;
}

export function disablePlugin(id: string) {
    assert(isPluginInstalled(id), id, "disable a non-installed plugin");

    if (startingPlugins.has(id)) cancelledStarts.add(id);
    pluginInstances.has(id) && stopPlugin(id);
    pluginSettings[id]!.enabled = false;
}

export async function installPlugin(id: string, start: boolean) {
    const manifest = registeredPlugins.get(id);

    assert(manifest, id, "install an non-registered plugin");
    assert(!isPluginInstalled(id), id, "install an already installed plugin");
    assert(isExternalPlugin(manifest), id, "install a core plugin");

    await updateAndWritePlugin(manifest.parentRepository, id, true);

    pluginSettings[id] = { enabled: true };
    if (start) await startPlugin(id);
}

export async function uninstallPlugin(id: string) {
    const manifest = registeredPlugins.get(id);

    assert(manifest, id, "uninstall an unregistered plugin");
    assert(isPluginInstalled(id), id, "uninstall a non-installed plugin");
    assert(isExternalPlugin(manifest), id, "uninstall a core plugin");

    if (startingPlugins.has(id)) cancelledStarts.add(id);
    pluginInstances.has(id) && stopPlugin(id);
    delete pluginSettings[id];

    await purgeStorage(`plugins/storage/${id}.json`);
    await removeFile(`plugins/scripts/${id}.js`);
}

export function startPlugin(id: string, options?: { throwIfDisabled?: boolean; disableWhenThrown?: boolean; }) {
    const pending = startingPlugins.get(id);
    if (pending) return pending;
    const start = Promise.resolve().then(() => startPluginInstance(id, options)).finally(() => {
        startingPlugins.delete(id);
        cancelledStarts.delete(id);
    });
    startingPlugins.set(id, start);
    return start;
}

async function startPluginInstance(id: string, { throwIfDisabled = false, disableWhenThrown = true } = {}) {
    if (cancelledStarts.has(id)) return;
    const manifest = registeredPlugins.get(id);

    assert(manifest, id, "start a non-registered plugin");
    assert(isPluginInstalled(id), id, "start a non-installed plugin");
    assert(!throwIfDisabled || pluginSettings[id]?.enabled, id, "start a disabled plugin");
    assert(!pluginInstances.has(id), id, "start an already started plugin");

    let pluginInstance: t.PluginInstanceInternal;

    if (isExternalPlugin(manifest)) {
        await preloadStorageIfExists(`plugins/storage/${id}.json`);
        if (cancelledStarts.has(id)) return;
        try {
            const iife = await readFile(manifest.jsPath!!);
            var instantiator = globalEvalWithSourceUrl(
                `(bunny,definePlugin)=>{${iife};return plugin?.default ?? plugin;}`,
                `bunny-plugin/${id}-${manifest.version}`
            ) as PluginInstantiator;
        } catch (error) {
            throw new Error("An error occured while parsing plugin's code, possibly a syntax error?", { cause: error });
        }

        if (cancelledStarts.has(id)) return;
        try {
            const api = createBunnyPluginApi(id);
            pluginInstance = instantiator(api.object, p => {
                return Object.assign(p, {
                    manifest
                }) as t.PluginInstanceInternal;
            });

            if (!pluginInstance) throw new Error(`Plugin '${id}' does not export a valid plugin instance`);

            apiObjects.set(id, api);
            pluginInstances.set(id, pluginInstance);
        } catch (error) {
            throw new Error("An error occured while instantiating plugin's code", { cause: error });
        }
    } else {
        const entry = corePluginsById.get(id);
        assert(entry, id, "start a non-existent core plugin");
        const legacyId = legacyPrefix + id.slice(RATOS_PLUGIN_PREFIX.length);
        if (id.startsWith(RATOS_PLUGIN_PREFIX) && pluginSettings[legacyId] && !replacedPlugins.has(id)) {
            const previous = `plugins/${legacyId}/settings.json`;
            const current = `plugins/${id}/settings.json`;
            if (!await fileExists(current) && await fileExists(previous)) await writeFile(current, await readFile(previous));
        }
        pluginInstance = Object.assign(entry.load(), { manifest });
        await pluginInstance.ready;
        if (cancelledStarts.has(id)) return;
        pluginInstances.set(id, pluginInstance);
    }

    try {
        const started = pluginInstance.start?.();
        if (started) await started;
        if (pluginInstances.get(id) !== pluginInstance) return;
        pluginSettings[id]!.enabled = true;
    } catch (error) {
        if (disableWhenThrown && isPluginInstalled(id)) disablePlugin(id);
        throw new Error("An error occured while starting the plugin", { cause: error });
    }
}

export function stopPlugin(id: string) {
    const instance = pluginInstances.get(id);
    assert(instance, id, "stop a non-started plugin");

    const obj = apiObjects.get(id);
    apiObjects.delete(id);
    pluginInstances.delete(id);
    try {
        instance.stop?.();
    } finally {
        obj?.disposers.forEach((dispose: Function) => dispose());
    }
}

export async function updateAllRepository() {
    try {
        await updateRepository(OFFICIAL_PLUGINS_REPO_URL);
    } catch (error) {
        console.error("Failed to update official plugins repository", error);
    }

    await Promise.allSettled(Object.keys(pluginRepositories).map(async repo => {
        if (repo !== OFFICIAL_PLUGINS_REPO_URL) {
            await updateRepository(repo);
        }
    }));
}

export async function updatePlugins() {
    await awaitStorage(pluginRepositories, pluginSettings);

    for (const { manifest, enabled } of corePlugins) {
        const { id } = manifest;
        const previous = id.startsWith(RATOS_PLUGIN_PREFIX) ? pluginSettings[legacyPrefix + id.slice(RATOS_PLUGIN_PREFIX.length)] : undefined;
        pluginSettings[id] ??= { enabled: (!replacedPlugins.has(id) ? previous?.enabled : undefined) ?? enabled };
        registeredPlugins.set(id, manifest);
    }

    const externalIds = Object.keys(pluginSettings).filter(id => !isCorePlugin(id) && !id.startsWith(legacyPrefix));
    await Promise.allSettled(externalIds.map(async id => {
        const path = `plugins/manifests/${id}.json`;
        if (await preloadStorageIfExists(path)) {
            const manifest = getPreloadedStorage<t.BunnyPluginManifest>(path);
            if (manifest) registeredPlugins.set(id, manifest);
        }
    }));
}

/**
 * @internal
 */
export async function initPlugins() {
    await Promise.all([awaitStorage(pluginRepositories, pluginSettings), awaitSettingsStorage(settings)]);
    if (isSafeMode()) return;

    await Promise.allSettled([...registeredPlugins.keys()].filter(isPluginEnabled).map(id => startPlugin(id)));
}

package io.github.revenge.xposed.modules

import android.content.res.AssetManager
import android.content.res.XModuleResources
import android.os.Looper
import de.robv.android.xposed.IXposedHookZygoteInit
import de.robv.android.xposed.XposedBridge
import de.robv.android.xposed.callbacks.XC_LoadPackage
import io.github.revenge.xposed.Constants
import io.github.revenge.xposed.HookStateHolder
import io.github.revenge.xposed.Module
import io.github.revenge.xposed.Utils.Log
import io.github.revenge.xposed.modules.HookScriptLoaderModule.PRELOADS_DIR
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeoutOrNull
import java.io.File
import java.lang.reflect.Method

object HookScriptLoaderModule : Module() {
    private lateinit var preloadsDir: File
    private lateinit var mainScript: File

    private lateinit var modulePath: String
    private lateinit var resources: XModuleResources
    var bridgelessPayload: (() -> String)? = null

    const val PRELOADS_DIR = "preloads"
    private const val BUNDLED_SCRIPT = "ratoscord.bundle"
    private const val STARTUP_TIMEOUT = 3000L

    override fun onInit(startupParam: IXposedHookZygoteInit.StartupParam) {
        this@HookScriptLoaderModule.modulePath = startupParam.modulePath
    }

    override fun onLoad(packageParam: XC_LoadPackage.LoadPackageParam) = with(packageParam) {
        val cacheDir = File(appInfo.dataDir, Constants.CACHE_DIR).apply { asDir() }
        val filesDir = File(appInfo.dataDir, Constants.FILES_DIR).apply { asDir() }

        preloadsDir = File(filesDir, PRELOADS_DIR).apply { asDir() }
        mainScript = File(cacheDir, Constants.MAIN_SCRIPT_FILE).apply { asFile() }

        val runtime = classLoader.safeLoadClass("com.facebook.react.runtime.ReactInstance")
        val hookedRuntime = runtime?.let { hook(it, bridgeless = true) } == true
        if (!hookedRuntime) listOf(
            "com.facebook.react.runtime.ReactInstance\$loadJSBundle$1",
            "com.facebook.react.runtime.ReactInstance$1",
            "com.facebook.react.bridge.CatalystInstanceImpl"
        ).mapNotNull { classLoader.safeLoadClass(it) }.forEach { hook(it, bridgeless = false) }
    }

    private fun hook(instance: Class<*>, bridgeless: Boolean): Boolean = runCatching {
        val suffix = if (bridgeless) emptyArray() else arrayOf(Boolean::class.javaPrimitiveType)
        val prefix = if (bridgeless) "loadJSBundle" else "loadScript"
        val loadScriptFromAssets = instance.method(
            "${prefix}FromAssets", AssetManager::class.java, String::class.java, *suffix
        )

        val loadScriptFromFile = instance.method(
            "${prefix}FromFile", String::class.java, String::class.java, *suffix
        )

        loadScriptFromAssets.hook {
            before {
                Log.i("Received call to ${loadScriptFromAssets.name}: ${args[1]}")
                runCustomScripts(loadScriptFromFile, loadScriptFromAssets, bridgeless)
            }
        }

        loadScriptFromFile.hook {
            before {
                Log.i("Received call to ${loadScriptFromFile.name}: ${args[0]}")
                runCustomScripts(loadScriptFromFile, loadScriptFromAssets, bridgeless)
            }
        }

        true
    }.onFailure {
        Log.e("Failed to hook script loading methods in ${instance.name}:", it)
    }.getOrDefault(false)

    private fun HookScope.runCustomScripts(loadScriptFromFile: Method, loadScriptFromAssets: Method, bridgeless: Boolean) {
        Log.i("Running custom scripts...")

        val hasCachedScript = mainScript.isFile && mainScript.length() > 0
        val hasEmbeddedScript = !hasCachedScript && runCatching {
            if (!::resources.isInitialized) resources = XModuleResources.createInstance(modulePath, null)
            resources.assets.list("")?.contains(BUNDLED_SCRIPT) == true
        }.getOrDefault(false)

        val needsDownload = UpdaterModule.isCustomUrlEnabled || (!hasCachedScript && !hasEmbeddedScript)
        val download = UpdaterModule.downloadScript(showUpdateDialog = !needsDownload, showErrorDialog = false)
        val ready = if (Looper.myLooper() == Looper.getMainLooper()) null else runBlocking {
            withTimeoutOrNull(STARTUP_TIMEOUT) {
                HookStateHolder.readyDeferred.await()
                if (needsDownload) download.join()
                true
            }
        }
        if (ready != true && !HookStateHolder.gotContext) {
            Log.w("Startup context unavailable; continuing without the Ratoscord bundle")
            return
        }

        val argumentSuffix = if (bridgeless) emptyArray() else arrayOf(args[2])
        val runScriptFile = { file: File ->
            Log.i("Loading script: ${file.absolutePath}")

            XposedBridge.invokeOriginalMethod(
                loadScriptFromFile, thisObject, arrayOf(file.absolutePath, file.absolutePath, *argumentSuffix)
            )

            Unit
        }

        try {
            if (bridgeless) {
                bridgelessPayload?.let { payload ->
                    val globals = File(mainScript.parentFile, "loader-payload.js")
                    globals.writeText(payload())
                    runScriptFile(globals)
                }
            }
            preloadsDir.walk().filter { it.isFile }.forEach(runScriptFile)

            if (mainScript.isFile && mainScript.length() > 0) {
                runScriptFile(mainScript)
            } else if (hasEmbeddedScript) {
                XposedBridge.invokeOriginalMethod(
                    loadScriptFromAssets,
                    thisObject,
                    arrayOf(resources.assets, "assets://$BUNDLED_SCRIPT", *argumentSuffix)
                )
            }
        } catch (e: Throwable) {
            Log.e("Unable to run scripts:", e)
        }
    }
}

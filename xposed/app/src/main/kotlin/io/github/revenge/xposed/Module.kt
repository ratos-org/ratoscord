package io.github.revenge.xposed

import android.app.Activity
import android.content.Context
import android.os.Build
import de.robv.android.xposed.IXposedHookZygoteInit
import de.robv.android.xposed.XC_MethodHook
import de.robv.android.xposed.XposedBridge
import de.robv.android.xposed.callbacks.XC_LoadPackage
import kotlinx.serialization.json.JsonObjectBuilder
import java.io.File
import java.lang.reflect.Method

data class AppInfo(
    val name: String,
    val packageName: String,
    val version: String,
    val versionCode: Long,
)

abstract class Module {
    @Deprecated("This will be removed in future versions. Payloads can be replaced via synchronous bridge methods.")
    open fun buildPayload(builder: JsonObjectBuilder) {
    }

    open fun onInit(startupParam: IXposedHookZygoteInit.StartupParam) {}

    open fun onLoad(packageParam: XC_LoadPackage.LoadPackageParam) {}

    open fun onContext(context: Context) {}

    open fun onActivity(activity: Activity) {}

    protected fun Context.getAppInfo(): AppInfo {
        val pInfo = packageManager.getPackageInfo(packageName, 0)
        val versionCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) pInfo.longVersionCode
        else @Suppress("DEPRECATION") pInfo.versionCode.toLong()

        return AppInfo(
            packageManager.getApplicationLabel(applicationInfo).toString(),
            packageName,
            pInfo.versionName ?: versionCode.toString(),
            versionCode,
        )
    }

    protected fun File.asDir() {
        if (!this.isDirectory) this.delete()
        this.mkdirs()
    }

    protected fun File.asFile() {
        if (!this.isFile) this.deleteRecursively()
    }

    protected fun Class<*>.method(
        name: String, vararg params: Class<*>?
    ): Method = getDeclaredMethod(name, *params).apply {
        isAccessible = true
    }

    protected fun ClassLoader.safeLoadClass(name: String): Class<*>? = runCatching { loadClass(name) }.getOrNull()

    protected fun Method.hook(hook: XC_MethodHook): XC_MethodHook.Unhook = XposedBridge.hookMethod(this, hook)

    protected fun Method.hook(block: MethodHookBuilder.() -> Unit): XC_MethodHook.Unhook =
        hook(MethodHookBuilder().apply(block).build())

    protected fun Class<*>.hookMethod(
        name: String, vararg params: Class<*>?, block: MethodHookBuilder.() -> Unit
    ): XC_MethodHook.Unhook = method(name, *params).hook(MethodHookBuilder().apply(block).build())

    protected class MethodHookBuilder {
        private var beforeBlock: (HookScope.() -> Unit)? = null
        private var afterBlock: (HookScope.() -> Unit)? = null

        fun before(block: HookScope.() -> Unit) {
            beforeBlock = block
        }

        fun after(block: HookScope.() -> Unit) {
            afterBlock = block
        }

        fun build(): XC_MethodHook = object : XC_MethodHook() {
            override fun beforeHookedMethod(param: MethodHookParam) {
                val b = beforeBlock
                if (b != null) {
                    val scope = HookScope(
                        param = param, proceed = { p ->
                            super.beforeHookedMethod(p)
                        })
                    scope.b()
                } else {
                    super.beforeHookedMethod(param)
                }
            }

            override fun afterHookedMethod(param: MethodHookParam) {
                val a = afterBlock
                if (a != null) {
                    val scope = HookScope(
                        param = param, proceed = { p ->
                            super.afterHookedMethod(p)
                        })
                    scope.a()
                } else {
                    super.afterHookedMethod(param)
                }
            }
        }
    }

    protected class HookScope internal constructor(
        val param: XC_MethodHook.MethodHookParam, private val proceed: (XC_MethodHook.MethodHookParam) -> Unit
    ) {
        fun proceed() = proceed(param)

        val thisObject: Any? get() = param.thisObject

        val args: Array<Any?> get() = param.args

        var result: Any?
            get() = param.result
            set(value) {
                param.result = value
            }

        var throwable: Throwable?
            get() = param.throwable
            set(value) {
                param.throwable = value
            }
    }
}
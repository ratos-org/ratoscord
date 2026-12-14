package io.github.revenge.xposed.modules.bridge

import de.robv.android.xposed.callbacks.XC_LoadPackage
import io.github.revenge.xposed.BuildConfig
import io.github.revenge.xposed.Constants
import io.github.revenge.xposed.Module
import io.github.revenge.xposed.Utils.Log
import java.lang.reflect.Method

typealias BridgeMethodCallback = (args: BridgeMethodArgs) -> Any?

typealias BridgeMethodArgs = ArrayList<Any>

object BridgeModule : Module() {
    private lateinit var readableMapGetString: Method
    private lateinit var readableMapToHashMap: Method
    private lateinit var argumentsMakeNative: Method

    private const val CALL_DATA_KEY = "revenge"
    private const val METHOD_NAME_KEY = "method"
    private const val METHOD_ARGS_KEY = "args"

    private val methods: MutableMap<String, BridgeMethodCallback> = mutableMapOf()

    fun registerMethod(name: String, callback: BridgeMethodCallback) {
        if (methods.containsKey(name)) Log.w("Bridge method already exists and will be overridden: $name")
        methods[name] = callback
    }

    override fun onLoad(packageParam: XC_LoadPackage.LoadPackageParam) = with(packageParam) {
        val arguments = classLoader.loadClass("com.facebook.react.bridge.Arguments")
        val readableMap = classLoader.loadClass("com.facebook.react.bridge.ReadableMap")
        val promise = classLoader.loadClass("com.facebook.react.bridge.Promise")

        val promiseResolve = promise.method("resolve", Object::class.java)
        argumentsMakeNative = arguments.method("makeNativeObject", Object::class.java)
        readableMapGetString = readableMap.method("getString", String::class.java)
        readableMapToHashMap = readableMap.method("toHashMap")

        classLoader.loadClass("com.horcrux.svg.RNSVGRenderableManager")
            .hookMethod("getBBox", Double::class.javaObjectType, readableMap) {
                before {
                    callBridgeMethod(readableMapToHashMap(args[1]!!))?.let { result = it.toNativeObject() }
                }
            }

        classLoader.loadClass("com.facebook.react.modules.blob.FileReaderModule")
            .hookMethod("readAsDataURL", readableMap, promise) {
                before {
                    val (readableMap, promise) = args
                    callBridgeMethod(readableMapToHashMap(readableMap!!))?.let {
                        promiseResolve.invoke(promise, it.toNativeObject())
                        result = null
                    }
                }
            }

        methods.clear()
        registerDefaultMethods()

        return@with
    }

    private fun registerDefaultMethods() {
        methods["revenge.info"] = {
            mapOf(
                "name" to Constants.LOADER_NAME, "version" to BuildConfig.VERSION_CODE
            )
        }

        methods["revenge.test"] = {
            mapOf(
                "string" to "string",
                "number" to 7256,
                "array" to listOf("testing", 527737, listOf(true)),
                "object" to mapOf("nested" to true),
                "boolean" to false,
                "args" to it,
            )
        }
    }

    private fun Any?.toNativeObject(): Any? = argumentsMakeNative.invoke(
        null, when (this) {
            Unit -> null
            else -> this
        }
    )

    private fun readableMapToHashMap(map: Any): HashMap<String, Any?> {
        @Suppress("UNCHECKED_CAST") return readableMapToHashMap.invoke(map) as HashMap<String, Any?>
    }

    private fun callBridgeMethod(hashMap: HashMap<String, Any?>): Map<String, Any?>? = try {
        val (method, args) = getBridgeCallData(hashMap) ?: return null
        val ret = method(args).toNativeObject()
        mapOf("result" to ret)
    } catch (e: Throwable) {
        mapOf("error" to e.stackTraceToString())
    }

    private fun getBridgeCallData(hashMap: HashMap<String, Any?>): Pair<BridgeMethodCallback, BridgeMethodArgs>? {
        @Suppress("UNCHECKED_CAST") val data = hashMap[CALL_DATA_KEY] as HashMap<String, Any?>?
        data ?: return null

        @Suppress("UNCHECKED_CAST") val name = data[METHOD_NAME_KEY] as String
        val method = methods[name]
        method ?: throw Error("Method not registered: $name")

        @Suppress("UNCHECKED_CAST") val args = data[METHOD_ARGS_KEY] as BridgeMethodArgs

        return Pair(method, args)
    }
}

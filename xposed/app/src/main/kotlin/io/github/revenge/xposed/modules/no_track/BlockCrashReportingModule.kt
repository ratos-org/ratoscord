package io.github.revenge.xposed.modules.no_track

import android.content.Context
import de.robv.android.xposed.callbacks.XC_LoadPackage
import io.github.revenge.xposed.Module
import io.github.revenge.xposed.Utils.Log

object BlockCrashReportingModule : Module() {
    override fun onLoad(packageParam: XC_LoadPackage.LoadPackageParam) = with(packageParam) {
        val crashReportingClass = classLoader.safeLoadClass("com.discord.crash_reporting.CrashReporting")
        crashReportingClass?.apply {

            runCatching {
                hookMethod("isDisabled") {
                    before {
                        Log.i("Forced CrashReporting.isDisabled() to true")
                        result = true
                    }
                }
            }.onFailure {
                hookMethod(
                    "init", Context::class.java, String::class.java
                ) {
                    before {
                        Log.i("Blocked CrashReporting initialization")
                        result = null
                    }
                }
            }
        }

        val sentryInitProviderClass = classLoader.safeLoadClass("io.sentry.android.core.SentryInitProvider")
        sentryInitProviderClass?.hookMethod("onCreate") {
            before {
                Log.i("Blocked SentryInitProvider initialization")
                result = true
            }
        }

        return@with
    }
}
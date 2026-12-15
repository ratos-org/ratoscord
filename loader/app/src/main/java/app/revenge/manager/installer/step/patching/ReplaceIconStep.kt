package app.revenge.manager.installer.step.patching

import android.content.Context
import com.github.diamondminer88.zip.ZipWriter
import app.revenge.manager.BuildConfig
import app.revenge.manager.R
import app.revenge.manager.installer.step.Step
import app.revenge.manager.installer.step.StepGroup
import app.revenge.manager.installer.step.StepRunner
import app.revenge.manager.installer.step.download.DownloadBaseStep
import app.revenge.manager.installer.utils.ArscUtil
import app.revenge.manager.installer.utils.ArscUtil.findDrawables
import app.revenge.manager.installer.utils.ArscUtil.getMainArscChunk
import app.revenge.manager.installer.utils.ArscUtil.replaceDrawable
import app.revenge.manager.installer.utils.ArscUtil.getAdaptiveIconFiles
import app.revenge.manager.installer.utils.AxmlUtil
import org.koin.core.component.inject

class ReplaceIconStep : Step() {

    private val context: Context by inject()

    override val group = StepGroup.PATCHING
    override val nameRes = R.string.step_change_icon

    override suspend fun run(runner: StepRunner) {
        val baseApk = runner.getCompletedStep<DownloadBaseStep>().workingCopy

        val arsc = ArscUtil.readArsc(baseApk)
        val table = arsc.getMainArscChunk()
        val iconRscIds = AxmlUtil.readManifestIconInfo(baseApk)
        val iconFiles = setOf(iconRscIds.squareIcon, iconRscIds.roundIcon)
            .flatMap { table.getAdaptiveIconFiles(it) }.toSet()
        val iconPath = "res/drawable/ratoscord_launcher_mark.png"
        val iconPathIndex = table.stringPool.addString(iconPath)
        val replacements = mutableMapOf<String, Int>()
        for (iconFile in iconFiles) {
            val patched = AxmlUtil.patchAdaptiveIcon(
                apk = baseApk,
                resourcePath = iconFile,
                backgroundColor = BuildConfig.MODDED_APP_ICON,
                replaceForeground = { table.replaceDrawable(it, iconPathIndex) },
            )
            if (patched) replacements[iconPath] = R.drawable.ratoscord_launcher_mark
        }

        val darkSplash = setOf("ic_splash_logo", "splash_logo")
        val lightSplash = setOf("ic_splash_logo_light", "splash_logo_light")
        for ((name, resourceId) in table.findDrawables(darkSplash + lightSplash)) {
            val lightTheme = name in lightSplash
            val path = if (lightTheme) {
                "res/drawable/ratoscord_splash_mono_escuro.png"
            } else {
                "res/drawable/ratoscord_splash_mono_claro.png"
            }
            if (table.replaceDrawable(resourceId, table.stringPool.addString(path, true))) {
                replacements[path] = if (lightTheme) R.drawable.ratoscord_splash_mono_escuro
                else R.drawable.ratoscord_splash_mono_claro
            }
        }
        if (replacements.isEmpty()) return

        ZipWriter(baseApk, true).use { zip ->
            for ((path, drawable) in replacements) {
                val bytes = context.resources.openRawResource(drawable).use { it.readBytes() }
                zip.writeEntry(path, bytes)
            }
            zip.deleteEntry("resources.arsc")
            zip.writeEntry("resources.arsc", arsc.toByteArray())
        }
    }

}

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
        if (iconFiles.isEmpty()) {
            runner.logger.i("No adaptive launcher icon found for this Discord version")
            return
        }
        val iconPath = "res/drawable/ratoscord_launcher_mark.png"
        val iconPathIndex = table.stringPool.addString(iconPath)
        var changed = false
        for (iconFile in iconFiles) {
            val patched = AxmlUtil.patchAdaptiveIcon(
                apk = baseApk,
                resourcePath = iconFile,
                backgroundColor = BuildConfig.MODDED_APP_ICON,
                replaceForeground = { table.replaceDrawable(it, iconPathIndex) },
            )
            changed = changed || patched
        }
        if (!changed) return

        val iconBytes = context.resources.openRawResource(R.drawable.ratoscord_launcher_mark).use { it.readBytes() }
        ZipWriter(baseApk, true).use {
            it.writeEntry(iconPath, iconBytes)
            it.deleteEntry("resources.arsc")
            it.writeEntry("resources.arsc", arsc.toByteArray())
        }
    }

}

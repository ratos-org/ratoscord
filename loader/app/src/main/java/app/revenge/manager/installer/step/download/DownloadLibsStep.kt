package app.revenge.manager.installer.step.download

import android.os.Build
import androidx.compose.runtime.Stable
import app.revenge.manager.R
import app.revenge.manager.installer.step.download.base.DownloadStep
import java.io.File

@Stable
class DownloadLibsStep(
    dir: File,
    workingDir: File,
    version: String
): DownloadStep() {

    private val arch = Build.SUPPORTED_ABIS.first().replace("-v", "_v")

    override val nameRes = R.string.step_dl_lib

    override val downloadMirrorUrlPath: String = "/tracker/download/$version/config.$arch"
    override val destination = dir.resolve("config.$arch-$version.apk")
    override val workingCopy = workingDir.resolve("config.$arch-$version.apk")

}
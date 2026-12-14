package app.revenge.manager.installer.step

import androidx.annotation.StringRes
import app.revenge.manager.R

enum class StepGroup(@StringRes val nameRes: Int) {
    DL(R.string.group_download),

    PATCHING(R.string.group_patch),

    INSTALLING(R.string.group_installing)
}
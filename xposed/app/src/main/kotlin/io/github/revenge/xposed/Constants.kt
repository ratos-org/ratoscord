package io.github.revenge.xposed

class Constants {
    companion object {
        const val TARGET_PACKAGE = "com.discord"
        const val TARGET_ACTIVITY = "$TARGET_PACKAGE.react_activities.ReactActivity"
        const val MAIN_ACTIVITY = "$TARGET_PACKAGE.main.MainActivity"

        const val FILES_DIR = "files/pyoncord"
        const val CACHE_DIR = "cache/ratoscord"
        const val MAIN_SCRIPT_FILE = "bundle.js"


        const val LOG_TAG = "Ratoscord"
        const val LOADER_NAME = "RatoscordXposed"
        const val USER_AGENT = "RatoscordXposed"
    }
}

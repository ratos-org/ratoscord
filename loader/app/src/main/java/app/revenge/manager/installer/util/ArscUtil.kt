// https://github.com/Aliucord/Manager/blob/main/app/src/main/kotlin/com/aliucord/manager/installer/util/ArscUtil.kt
package app.revenge.manager.installer.utils

import com.github.diamondminer88.zip.ZipReader
import com.google.devrel.gmscore.tools.apk.arsc.*
import java.io.File

object ArscUtil {
    fun readArsc(apk: File): BinaryResourceFile {
        val bytes = ZipReader(apk).use { it.openEntry("resources.arsc")?.read() }
            ?: error("APK missing resources.arsc")

        return try {
            BinaryResourceFile(bytes)
        } catch (t: Throwable) {
            throw Error("Failed to parse resources.arsc", t)
        }
    }

    fun BinaryResourceFile.getMainArscChunk(): ResourceTableChunk {
        if (this.chunks.size > 1)
            error("More than 1 top level chunk in resources.arsc")

        return this.chunks.first() as? ResourceTableChunk
            ?: error("Invalid top-level resources.arsc chunk")
    }

    fun ResourceTableChunk.replaceDrawable(resourceId: BinaryResourceIdentifier, newPath: Int): Boolean {
        val packageChunk = this.packages.find { it.id == resourceId.packageId() } ?: return false
        var replaced = false
        for (chunk in packageChunk.getTypeChunks(resourceId.typeId())) {
            val entry = runCatching { chunk.getEntry(resourceId.entryId()) }.getOrNull() ?: continue
            if (entry.isComplex) continue
            entry.value().setValue(BinaryResourceValue.Type.STRING, newPath)
            chunk.overrideEntry(resourceId.entryId(), entry)
            replaced = true
        }
        return replaced
    }

    fun ResourceTableChunk.findDrawables(names: Set<String>): Map<String, BinaryResourceIdentifier> = buildMap {
        for (packageChunk in packages) {
            for (chunk in packageChunk.getTypeChunks("drawable")) {
                for (index in 0 until chunk.totalEntryCount) {
                    val entry = chunk.getEntry(index) ?: continue
                    val name = entry.key()
                    if (name in names) {
                        put(name, BinaryResourceIdentifier.create(packageChunk.id, chunk.id, index))
                    }
                }
            }
        }
    }

    fun ResourceTableChunk.getAdaptiveIconFiles(resourceId: BinaryResourceIdentifier): List<String> {
        val packageChunk = this.packages.find { it.id == resourceId.packageId() }
            ?: return emptyList()
        return packageChunk.getTypeChunks(resourceId.typeId()).mapNotNull { chunk ->
            if (!chunk.configuration.toString().startsWith("anydpi")) return@mapNotNull null
            val entry = runCatching { chunk.getEntry(resourceId.entryId()) }.getOrNull()
                ?: return@mapNotNull null
            if (entry.isComplex || entry.value().type() != BinaryResourceValue.Type.STRING) return@mapNotNull null
            this.stringPool.getString(entry.value().data()).takeIf { it.endsWith(".xml") }
        }
    }
}

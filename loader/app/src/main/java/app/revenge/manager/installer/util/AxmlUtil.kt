// https://github.com/Aliucord/Manager/blob/main/app/src/main/kotlin/com/aliucord/manager/installer/util/AxmlUtil.kt
package app.revenge.manager.installer.utils

import app.revenge.manager.utils.find
import com.github.diamondminer88.zip.ZipReader
import com.github.diamondminer88.zip.ZipWriter
import com.google.devrel.gmscore.tools.apk.arsc.*
import java.io.File

object AxmlUtil {
    private fun readAxml(apk: File, resourcePath: String): BinaryResourceFile {
        val bytes = ZipReader(apk).use { it.openEntry(resourcePath)?.read() }
            ?: error("APK missing resource file at $resourcePath")

        return try {
            BinaryResourceFile(bytes)
        } catch (t: Throwable) {
            throw Error("Failed to parse axml at $resourcePath", t)
        }
    }

    private fun BinaryResourceFile.getMainAxmlChunk(): XmlChunk {
        if (this.chunks.size > 1)
            error("More than 1 top level chunk in axml")

        return this.chunks.first() as? XmlChunk
            ?: error("Invalid top-level axml chunk")
    }

    private fun XmlChunk.getStartElementChunk(name: String): XmlStartElementChunk? {
        val nameIdx = this.stringPool.indexOf(name)

        return this.chunks
            .find { it is XmlStartElementChunk && it.nameIndex == nameIdx }
            as? XmlStartElementChunk
    }

    private fun XmlStartElementChunk.getAttribute(name: String): XmlAttribute? {
        val nameIdx = (this.parent as XmlChunk).stringPool.indexOf(name)

        return this.attributes
            .find { it.nameIndex() == nameIdx }
    }

    fun patchAdaptiveIcon(
        apk: File,
        resourcePath: String,
        backgroundColor: Int,
        replaceForeground: (BinaryResourceIdentifier) -> Boolean,
    ): Boolean {
        val xml = readAxml(apk, resourcePath)
        val xmlChunk = xml.getMainAxmlChunk()
        if (xmlChunk.getStartElementChunk("adaptive-icon") == null) return false

        val foreground = xmlChunk.getStartElementChunk("foreground")?.getAttribute("drawable")?.typedValue() ?: return false
        if (foreground.type() != BinaryResourceValue.Type.REFERENCE) return false
        val foregroundId = BinaryResourceIdentifier.create(foreground.data())

        val background = xmlChunk.getStartElementChunk("background")?.getAttribute("drawable")?.typedValue() ?: return false
        if (!replaceForeground(foregroundId)) return false
        background.setValue(BinaryResourceValue.Type.INT_COLOR_ARGB8, backgroundColor)

        xmlChunk.getStartElementChunk("monochrome")?.getAttribute("drawable")?.typedValue()
            ?.setValue(BinaryResourceValue.Type.REFERENCE, foregroundId.resourceId())

        ZipWriter(apk, true).use { zip ->
            zip.deleteEntry(resourcePath)
            zip.writeEntry(resourcePath, xml.toByteArray())
        }
        return true
    }

    fun readManifestIconInfo(apk: File): ManifestIconInfo {
        val manifestBytes = ZipReader(apk).use { it.openEntry("AndroidManifest.xml")?.read() }
            ?: error("APK missing manifest")
        val manifest = BinaryResourceFile(manifestBytes)
        val mainChunk = manifest.getMainAxmlChunk()

        val iconStringIdx = mainChunk.stringPool.indexOf("icon")
        val roundIconStringIdx = mainChunk.stringPool.indexOf("roundIcon")
        val applicationStringIdx = mainChunk.stringPool.indexOf("application")

        val applicationChunk = mainChunk.chunks
            .find { it is XmlStartElementChunk && it.nameIndex == applicationStringIdx } as? XmlStartElementChunk
            ?: error("Unable to find <application> in manifest")

        val squareIcon = applicationChunk.attributes
            .find { it.nameIndex() == iconStringIdx }
            ?: error("Unable to find android:icon in manifest")

        val roundIcon = applicationChunk.attributes
            .find { it.nameIndex() == roundIconStringIdx }
            ?.takeIf { it.typedValue().type() == BinaryResourceValue.Type.REFERENCE }
            ?: squareIcon

        assert(squareIcon.typedValue().type() == BinaryResourceValue.Type.REFERENCE)
        assert(roundIcon.typedValue().type() == BinaryResourceValue.Type.REFERENCE)

        return ManifestIconInfo(
            squareIcon = BinaryResourceIdentifier.create(squareIcon.typedValue().data()),
            roundIcon = BinaryResourceIdentifier.create(roundIcon.typedValue().data()),
        )
    }

    data class ManifestIconInfo(
        val squareIcon: BinaryResourceIdentifier,
        val roundIcon: BinaryResourceIdentifier,
    )
}

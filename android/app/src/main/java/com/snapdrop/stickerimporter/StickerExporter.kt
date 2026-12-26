package com.snapdrop.stickerimporter

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.OpenableColumns
import androidx.core.content.FileProvider
import java.io.File

data class StickerAsset(
    val uri: Uri,
    val displayName: String,
    val mimeType: String,
    val sizeBytes: Long,
    val isWithinTarget: Boolean,
)

object StickerExporter {
    private const val SNAPCHAT_PACKAGE = "com.snapchat.android"
    private const val MAX_TARGET_BYTES = 1000L * 1024L

    fun inspectUri(context: Context, uri: Uri): StickerAsset {
        var name = "sticker_${System.currentTimeMillis()}.gif"
        var size = 0L
        context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                if (nameIdx >= 0) name = cursor.getString(nameIdx) ?: name
                if (sizeIdx >= 0) size = cursor.getLong(sizeIdx)
            }
        }
        val mime = context.contentResolver.getType(uri) ?: "image/gif"
        return StickerAsset(
            uri = uri,
            displayName = name,
            mimeType = mime,
            sizeBytes = size,
            isWithinTarget = size in 1..MAX_TARGET_BYTES
        )
    }

    fun saveBatchToGallery(
        context: Context,
        assets: List<StickerAsset>,
        folderName: String
    ): Int {
        var saved = 0
        val resolver = context.contentResolver
        for (asset in assets) {
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, asset.displayName)
                put(MediaStore.Images.Media.MIME_TYPE, asset.mimeType)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    put(
                        MediaStore.Images.Media.RELATIVE_PATH,
                        Environment.DIRECTORY_PICTURES + "/$folderName"
                    )
                    put(MediaStore.Images.Media.IS_PENDING, 1)
                }
            }
            val destUri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                ?: continue
            resolver.openInputStream(asset.uri)?.use { input ->
                resolver.openOutputStream(destUri)?.use { output ->
                    input.copyTo(output)
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                values.clear()
                values.put(MediaStore.Images.Media.IS_PENDING, 0)
                resolver.update(destUri, values, null, null)
            }
            saved += 1
        }
        return saved
    }

    private fun copyToShareCache(context: Context, asset: StickerAsset): Uri {
        val dir = File(context.cacheDir, "shared_stickers").apply { mkdirs() }
        val ext = when (asset.mimeType) {
            "image/webp" -> "webp"
            "image/png" -> "png"
            else -> "gif"
        }
        val safeName = asset.displayName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
        val fileName = if (safeName.endsWith(".$ext")) safeName else "$safeName.$ext"
        val outFile = File(dir, fileName)
        context.contentResolver.openInputStream(asset.uri)?.use { input ->
            outFile.outputStream().use { output -> input.copyTo(output) }
        }
        return FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            outFile
        )
    }

    fun sendSingleToSnapchat(
        context: Context,
        asset: StickerAsset,
        openSnapchatDirectly: Boolean
    ) {
        val shareUri = copyToShareCache(context, asset)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = asset.mimeType
            putExtra(Intent.EXTRA_STREAM, shareUri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            if (openSnapchatDirectly && isSnapchatInstalled(context)) {
                setPackage(SNAPCHAT_PACKAGE)
            }
        }
        val target = if (openSnapchatDirectly && isSnapchatInstalled(context)) {
            intent
        } else {
            Intent.createChooser(intent, "Send sticker to Snapchat")
        }
        context.startActivity(target)
    }

    fun sendBatchToSnapchat(
        context: Context,
        assets: List<StickerAsset>,
        openSnapchatDirectly: Boolean
    ) {
        if (assets.isEmpty()) return
        if (assets.size == 1) {
            sendSingleToSnapchat(context, assets.first(), openSnapchatDirectly)
            return
        }
        saveBatchToGallery(context, assets, "SnapDrop Stickers")
        val uris = ArrayList(assets.map { copyToShareCache(context, it) })
        val intent = Intent(Intent.ACTION_SEND_MULTIPLE).apply {
            type = "image/gif"
            putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            if (openSnapchatDirectly && isSnapchatInstalled(context)) {
                setPackage(SNAPCHAT_PACKAGE)
            }
        }
        val target = if (openSnapchatDirectly && isSnapchatInstalled(context)) {
            intent
        } else {
            Intent.createChooser(intent, "Import stickers to Snapchat")
        }
        context.startActivity(target)
    }

    private fun isSnapchatInstalled(context: Context): Boolean {
        return try {
            context.packageManager.getPackageInfo(SNAPCHAT_PACKAGE, 0)
            true
        } catch (_: Exception) {
            false
        }
    }
}

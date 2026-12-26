package com.snapdrop.stickerimporter

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import coil.decode.GifDecoder
import coil.decode.ImageDecoderDecoder
import coil.request.ImageRequest

class MainActivity : ComponentActivity() {
    private val incomingUris = mutableStateListOf<Uri>()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleIncomingShare(intent)

        setContent {
            MaterialTheme(
                colorScheme = lightColorScheme(
                    primary = Color(0xFFFFE800),
                    onPrimary = Color(0xFF111110),
                    background = Color(0xFFF6F6F3),
                    surface = Color(0xFFFFFFFF),
                )
            ) {
                SnapDropScreen(
                    initialUris = incomingUris,
                    onClearIncoming = { incomingUris.clear() }
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIncomingShare(intent)
    }

    @Suppress("DEPRECATION")
    private fun handleIncomingShare(intent: Intent?) {
        when (intent?.action) {
            Intent.ACTION_SEND -> {
                val uri = if (Build.VERSION.SDK_INT >= 33) {
                    intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                } else {
                    intent.getParcelableExtra(Intent.EXTRA_STREAM)
                }
                uri?.let { if (!incomingUris.contains(it)) incomingUris.add(it) }
            }
            Intent.ACTION_SEND_MULTIPLE -> {
                val uris = if (Build.VERSION.SDK_INT >= 33) {
                    intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
                } else {
                    intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM)
                }
                uris?.forEach { if (!incomingUris.contains(it)) incomingUris.add(it) }
            }
        }
    }
}

private fun formatFileSize(bytes: Long): String {
    if (bytes <= 0L) return "Size unknown"
    val kb = bytes / 1024.0
    if (kb < 1024.0) return "${kb.toInt()} KB"
    val mb = kb / 1024.0
    return String.format("%.1f MB", mb)
}

@Composable
private fun SnapDropScreen(
    initialUris: List<Uri>,
    onClearIncoming: () -> Unit,
) {
    val context = LocalContext.current
    var queue by remember { mutableStateOf<List<StickerAsset>>(emptyList()) }
    var selectedUris by remember { mutableStateOf<Set<Uri>>(emptySet()) }
    var statusText by remember { mutableStateOf("Pick one or more GIF stickers from your gallery (up to 50 MB each).") }

    LaunchedEffect(initialUris.size) {
        if (initialUris.isNotEmpty()) {
            val imported = initialUris.map { StickerExporter.inspectUri(context, it) }
            queue = (imported + queue).distinctBy { it.uri }
            statusText = "Added ${imported.size} shared sticker(s) to queue."
            onClearIncoming()
        }
    }

    val multiPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickMultipleVisualMedia(maxItems = 50)
    ) { uris ->
        if (uris.isNotEmpty()) {
            val assets = uris.map { StickerExporter.inspectUri(context, it) }
            queue = (assets + queue).distinctBy { it.uri }
            statusText = "${queue.size} sticker(s) ready for Snapchat."
        }
    }

    val exportTargets = remember(queue, selectedUris) {
        val checked = queue.filter { selectedUris.contains(it.uri) }
        if (checked.isNotEmpty()) checked else queue
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            if (queue.isNotEmpty()) {
                Surface(shadowElevation = 4.dp) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        OutlinedButton(
                            onClick = {
                                val saved = StickerExporter.saveBatchToGallery(
                                    context = context,
                                    assets = exportTargets,
                                    folderName = "SnapDrop Stickers"
                                )
                                statusText = "Saved $saved sticker(s) to Pictures/SnapDrop Stickers."
                            },
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Save (${exportTargets.size})")
                        }
                        Button(
                            onClick = {
                                StickerExporter.sendBatchToSnapchat(
                                    context = context,
                                    assets = exportTargets,
                                    openSnapchatDirectly = true
                                )
                            },
                            modifier = Modifier.weight(1.3f)
                        ) {
                            Text("Send (${exportTargets.size})", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "SnapDrop",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.ExtraBold
            )
            Text(
                text = statusText,
                style = MaterialTheme.typography.bodyMedium,
                color = Color(0xFF5C5C57)
            )
            Button(
                onClick = {
                    multiPicker.launch(
                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                    )
                },
                modifier = Modifier.fillMaxWidth().height(52.dp)
            ) {
                Text("Select GIF Stickers from Gallery", fontWeight = FontWeight.SemiBold)
            }

            if (queue.isNotEmpty()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val allChecked = selectedUris.size == queue.size && queue.isNotEmpty()
                    TextButton(
                        onClick = {
                            selectedUris = if (allChecked) emptySet() else queue.map { it.uri }.toSet()
                        }
                    ) {
                        Text(if (allChecked) "Deselect All" else "Select All")
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        if (selectedUris.isNotEmpty()) {
                            TextButton(
                                onClick = {
                                    val removedCount = selectedUris.size
                                    queue = queue.filterNot { selectedUris.contains(it.uri) }
                                    selectedUris = emptySet()
                                    statusText = "Removed $removedCount selected sticker(s)."
                                }
                            ) {
                                Text(
                                    "Remove Selected (${selectedUris.size})",
                                    color = Color(0xFFBE123C),
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                        TextButton(
                            onClick = {
                                queue = emptyList()
                                selectedUris = emptySet()
                                statusText = "Cleared all stickers from queue."
                            }
                        ) {
                            Text("Clear All", color = Color(0xFF5C5C57))
                        }
                    }
                }
            }

            if (queue.isEmpty()) {
                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "Supports large GIF, WebP, and PNG files up to 50 MB each",
                        color = Color(0xFF5C5C57)
                    )
                }
            } else {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(2),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    items(queue, key = { it.uri.toString() }) { asset ->
                        val isSelected = selectedUris.contains(asset.uri)
                        StickerCard(
                            asset = asset,
                            isSelected = isSelected,
                            onToggleSelect = {
                                selectedUris = if (isSelected) {
                                    selectedUris - asset.uri
                                } else {
                                    selectedUris + asset.uri
                                }
                            },
                            onSendOne = {
                                StickerExporter.sendSingleToSnapchat(
                                    context = context,
                                    asset = asset,
                                    openSnapchatDirectly = true
                                )
                            },
                            onRemove = {
                                queue = queue.filterNot { it.uri == asset.uri }
                                selectedUris = selectedUris - asset.uri
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun StickerCard(
    asset: StickerAsset,
    isSelected: Boolean,
    onToggleSelect: () -> Unit,
    onSendOne: () -> Unit,
    onRemove: () -> Unit,
) {
    val context = LocalContext.current
    val request = remember(asset.uri) {
        ImageRequest.Builder(context)
            .data(asset.uri)
            .decoderFactory(
                if (Build.VERSION.SDK_INT >= 28) ImageDecoderDecoder.Factory()
                else GifDecoder.Factory()
            )
            .build()
    }

    Card {
        Column(
            modifier = Modifier.padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Box(modifier = Modifier.fillMaxWidth()) {
                AsyncImage(
                    model = request,
                    contentDescription = asset.displayName,
                    modifier = Modifier.fillMaxWidth().height(110.dp)
                )
                Checkbox(
                    checked = isSelected,
                    onCheckedChange = { onToggleSelect() },
                    modifier = Modifier.align(Alignment.TopEnd)
                )
            }
            Text(asset.displayName, maxLines = 1, fontWeight = FontWeight.SemiBold)
            Text(
                "${formatFileSize(asset.sizeBytes)} · ${if (asset.isWithinTarget) "Ready" else "Large"}",
                style = MaterialTheme.typography.labelSmall,
                color = if (asset.isWithinTarget) Color(0xFF0F766E) else Color(0xFFB45309)
            )
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                TextButton(onClick = onSendOne) { Text("Send") }
                TextButton(onClick = onRemove) { Text("Remove") }
            }
        }
    }
}

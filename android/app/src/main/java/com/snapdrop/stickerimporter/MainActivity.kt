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

@Composable
private fun SnapDropScreen(
    initialUris: List<Uri>,
    onClearIncoming: () -> Unit,
) {
    val context = LocalContext.current
    var queue by remember { mutableStateOf<List<StickerAsset>>(emptyList()) }
    var statusText by remember { mutableStateOf("Pick one or more GIF stickers from your gallery.") }

    LaunchedEffect(initialUris.size) {
        if (initialUris.isNotEmpty()) {
            val imported = initialUris.map { StickerExporter.inspectUri(context, it) }
            queue = (imported + queue).distinctBy { it.uri }
            statusText = "Added ${imported.size} shared sticker(s) to queue."
            onClearIncoming()
        }
    }

    val multiPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickMultipleVisualMedia(maxItems = 25)
    ) { uris ->
        if (uris.isNotEmpty()) {
            val assets = uris.map { StickerExporter.inspectUri(context, it) }
            queue = (assets + queue).distinctBy { it.uri }
            statusText = "${queue.size} sticker(s) ready for Snapchat."
        }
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
                                    assets = queue,
                                    folderName = "SnapDrop Stickers"
                                )
                                statusText = "Saved $saved sticker(s) to Pictures/SnapDrop Stickers."
                            },
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Save All")
                        }
                        Button(
                            onClick = {
                                StickerExporter.sendBatchToSnapchat(
                                    context = context,
                                    assets = queue,
                                    openSnapchatDirectly = true
                                )
                            },
                            modifier = Modifier.weight(1.2f)
                        ) {
                            Text("Send to Snapchat", fontWeight = FontWeight.Bold)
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
            verticalArrangement = Arrangement.spacedBy(16.dp)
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

            if (queue.isEmpty()) {
                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "Recommended size: under 1000 KB per GIF",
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
                        StickerCard(
                            asset = asset,
                            onSendOne = {
                                StickerExporter.sendSingleToSnapchat(
                                    context = context,
                                    asset = asset,
                                    openSnapchatDirectly = true
                                )
                            },
                            onRemove = { queue = queue.filterNot { it.uri == asset.uri } }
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
            AsyncImage(
                model = request,
                contentDescription = asset.displayName,
                modifier = Modifier.fillMaxWidth().height(110.dp)
            )
            Text(asset.displayName, maxLines = 1, fontWeight = FontWeight.SemiBold)
            Text(
                "${asset.sizeBytes / 1024} KB · ${if (asset.isWithinTarget) "Ready" else "Large"}",
                style = MaterialTheme.typography.labelSmall,
                color = if (asset.isWithinTarget) Color(0xFF0F766E) else Color(0xFFB45309)
            )
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                TextButton(onClick = onSendOne) { Text("Send") }
                TextButton(onClick = onRemove) { Text("Remove") }
            }
        }
    }
}

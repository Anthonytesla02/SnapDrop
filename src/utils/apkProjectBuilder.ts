import type { ApkConfig } from '../types';

export interface ApkFileEntry {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'yaml' | 'properties' | 'markdown';
  label: string;
  content: string;
}

/**
 * Generates a complete, self-contained Codemagic.io-ready Android (Kotlin + Compose)
 * repository with codemagic.yaml, Gradle properties, launcher icons, themes,
 * FileProvider, and Snapchat share intent dispatchers.
 */
export function buildCodemagicYaml(config: ApkConfig): string {
  const appName = config.appName.trim() || 'SnapDrop';
  const pkg = config.packageName.trim() || 'com.snapdrop.stickerimporter';
  const email = config.codemagicNotifyEmail.trim();
  const includeDebug = config.codemagicMode === 'debug' || config.codemagicMode === 'both';
  const includeRelease =
    config.codemagicMode === 'release' ||
    config.codemagicMode === 'both' ||
    config.includeReleaseSigning;

  const emailBlock = email
    ? `      email:
        recipients:
          - ${email}
        notify:
          success: true
          failure: true`
    : `      # Uncomment to receive email notifications with your build status:
      # email:
      #   recipients:
      #     - you@example.com
      #   notify:
      #     success: true
      #     failure: true`;

  const debugWorkflow = includeDebug
    ? `  android-debug-apk:
    name: ${appName} Debug APK
    max_build_duration: 30
    instance_type: ${config.codemagicInstance}
    environment:
      java: 17
      vars:
        PACKAGE_NAME: "${pkg}"
        GRADLE_VERSION: "8.7"
    triggering:
      events:
        - push
      branch_patterns:
        - pattern: main
          include: true
          source: true
    scripts:
      - name: Configure Android SDK location
        script: |
          echo "sdk.dir=\${ANDROID_SDK_ROOT:-$ANDROID_HOME}" > "$CM_BUILD_DIR/local.properties"
      - name: Ensure Gradle wrapper is available
        script: |
          if [ ! -f "./gradlew" ]; then
            if command -v gradle >/dev/null 2>&1; then
              gradle wrapper --gradle-version "$GRADLE_VERSION"
            else
              curl -fsSL "https://services.gradle.org/distributions/gradle-\${GRADLE_VERSION}-bin.zip" -o /tmp/gradle.zip
              unzip -q /tmp/gradle.zip -d /tmp
              "/tmp/gradle-\${GRADLE_VERSION}/bin/gradle" wrapper --gradle-version "$GRADLE_VERSION"
              rm -f /tmp/gradle.zip
            fi
          fi
          chmod +x ./gradlew
      - name: Build Debug APK
        script: |
          ./gradlew clean assembleDebug --stacktrace
    artifacts:
      - app/build/outputs/apk/debug/*.apk
    publishing:
${emailBlock}`
    : '';

  const releaseWorkflow = includeRelease
    ? `  android-release-apk:
    name: ${appName} Release APK (Signed)
    max_build_duration: 30
    instance_type: ${config.codemagicInstance}
    environment:
      java: 17
      android_signing:
        - snapdrop_keystore
      vars:
        PACKAGE_NAME: "${pkg}"
        GRADLE_VERSION: "8.7"
    scripts:
      - name: Configure Android SDK location
        script: |
          echo "sdk.dir=\${ANDROID_SDK_ROOT:-$ANDROID_HOME}" > "$CM_BUILD_DIR/local.properties"
      - name: Ensure Gradle wrapper is available
        script: |
          if [ ! -f "./gradlew" ]; then
            if command -v gradle >/dev/null 2>&1; then
              gradle wrapper --gradle-version "$GRADLE_VERSION"
            else
              curl -fsSL "https://services.gradle.org/distributions/gradle-\${GRADLE_VERSION}-bin.zip" -o /tmp/gradle.zip
              unzip -q /tmp/gradle.zip -d /tmp
              "/tmp/gradle-\${GRADLE_VERSION}/bin/gradle" wrapper --gradle-version "$GRADLE_VERSION"
              rm -f /tmp/gradle.zip
            fi
          fi
          chmod +x ./gradlew
      - name: Build Signed Release APK
        script: |
          ./gradlew clean assembleRelease --stacktrace
    artifacts:
      - app/build/outputs/apk/release/*.apk
      - app/build/outputs/mapping/release/mapping.txt
    publishing:
${emailBlock}`
    : '';

  return [
    `# Codemagic CI/CD configuration for ${appName}`,
    '# Push this repository to GitHub/GitLab/Bitbucket and select it in codemagic.io',
    'workflows:',
    [debugWorkflow, releaseWorkflow].filter(Boolean).join('\n\n'),
    '',
  ].join('\n');
}

export function buildAndroidApkProject(config: ApkConfig): ApkFileEntry[] {
  const pkg = config.packageName.trim() || 'com.snapdrop.stickerimporter';
  const pkgPath = pkg.replace(/\./g, '/');
  const appName = config.appName.trim() || 'SnapDrop';
  const folderName = config.targetFolderName.trim() || 'SnapDrop Stickers';
  const maxKb = config.maxStickerSizeKb;
  const codemagicYaml = buildCodemagicYaml(config);

  const shareReceiverBlock = config.includeShareReceiver
    ? `
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="image/gif" />
                <data android:mimeType="image/webp" />
                <data android:mimeType="image/png" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND_MULTIPLE" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="image/gif" />
                <data android:mimeType="image/webp" />
                <data android:mimeType="image/png" />
            </intent-filter>`
    : '';

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <queries>
        <package android:name="com.snapchat.android" />
        <intent>
            <action android:name="android.intent.action.SEND" />
            <data android:mimeType="image/gif" />
        </intent>
    </queries>

    <uses-permission
        android:name="android.permission.READ_EXTERNAL_STORAGE"
        android:maxSdkVersion="32" />

    <application
        android:allowBackup="true"
        android:largeHeap="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.SnapDrop">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>${shareReceiverBlock}
        </activity>

        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
    </application>
</manifest>
`;

  const mainActivityKt = `package ${pkg}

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
    if (kb < 1024.0) return "\${kb.toInt()} KB"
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
            statusText = "Added \${imported.size} shared sticker(s) to queue."
            onClearIncoming()
        }
    }

    val multiPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickMultipleVisualMedia(maxItems = 50)
    ) { uris ->
        if (uris.isNotEmpty()) {
            val assets = uris.map { StickerExporter.inspectUri(context, it) }
            queue = (assets + queue).distinctBy { it.uri }
            statusText = "\${queue.size} sticker(s) ready for Snapchat."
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
                                    folderName = "${folderName}"
                                )
                                statusText = "Saved \$saved sticker(s) to Pictures/${folderName}."
                            },
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Save (\${exportTargets.size})")
                        }
                        Button(
                            onClick = {
                                StickerExporter.sendBatchToSnapchat(
                                    context = context,
                                    assets = exportTargets,
                                    openSnapchatDirectly = ${config.autoOpenSnapchat}
                                )
                            },
                            modifier = Modifier.weight(1.3f)
                        ) {
                            Text("Send (\${exportTargets.size})", fontWeight = FontWeight.Bold)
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
                text = "${appName}",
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
                                    statusText = "Removed \$removedCount selected sticker(s)."
                                }
                            ) {
                                Text(
                                    "Remove Selected (\${selectedUris.size})",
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
                                    openSnapchatDirectly = ${config.autoOpenSnapchat}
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
                "\${formatFileSize(asset.sizeBytes)} · \${if (asset.isWithinTarget) "Ready" else "Large"}",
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
`;

  const exporterKt = `package ${pkg}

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
    private const val MAX_TARGET_BYTES = ${maxKb}L * 1024L

    fun inspectUri(context: Context, uri: Uri): StickerAsset {
        var name = "sticker_\${System.currentTimeMillis()}.gif"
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
            isWithinTarget = size <= MAX_TARGET_BYTES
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
        val fileName = if (safeName.endsWith(".$ext")) safeName else "\$safeName.$ext"
        val outFile = File(dir, fileName)
        context.contentResolver.openInputStream(asset.uri)?.use { input ->
            outFile.outputStream().use { output -> input.copyTo(output) }
        }
        return FileProvider.getUriForFile(
            context,
            "\${context.packageName}.fileprovider",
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
        saveBatchToGallery(context, assets, "${folderName}")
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
`;

  const appGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${pkg}"
    compileSdk = 34

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${config.minSdk}
        targetSdk = 34
        versionCode = (System.getenv("PROJECT_BUILD_NUMBER")?.toIntOrNull()) ?: 1
        versionName = "${config.versionName}"
    }

    signingConfigs {
        create("release") {
            val keystorePath = System.getenv("CM_KEYSTORE_PATH")
            if (!keystorePath.isNullOrBlank()) {
                storeFile = file(keystorePath)
                storePassword = System.getenv("CM_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("CM_KEY_ALIAS")
                keyPassword = System.getenv("CM_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            val keystorePath = System.getenv("CM_KEYSTORE_PATH")
            if (!keystorePath.isNullOrBlank()) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    buildFeatures {
        compose = true
    }

    composeOptions {
        kotlinCompilerExtensionVersion = "1.5.14"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.06.00"))
    implementation("androidx.activity:activity-compose:1.9.1")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("io.coil-kt:coil-compose:2.6.0")
    implementation("io.coil-kt:coil-gif:2.6.0")
    implementation("androidx.core:core-ktx:1.13.1")
}
`;

  const rootGradle = `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`;

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${appName.replace(/[^a-zA-Z0-9]/g, '') || 'SnapDrop'}"
include(":app")
`;

  const gradleProperties = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.nonTransitiveRClass=true
kotlin.code.style=official
`;

  const gradleWrapperProps = `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.7-bin.zip
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`;

  const proguardRules = `# Keep Coil GIF decoders and Compose metadata intact
-keepattributes *Annotation*
`;

  const filePathsXml = `<?xml version="1.0" encoding="utf-8"?>
<paths>
    <cache-path name="shared_stickers" path="shared_stickers/" />
</paths>
`;

  const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${appName}</string>
</resources>
`;

  const themesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.SnapDrop" parent="android:Theme.Material.Light.NoActionBar">
        <item name="android:statusBarColor">#FFE800</item>
        <item name="android:windowLightStatusBar">true</item>
    </style>
</resources>
`;

  const icLauncherBg = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFE800"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`;

  const icLauncherFg = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#111110"
        android:pathData="M34,27h28l12,12v34c0,4.4 -3.6,8 -8,8H34c-4.4,0 -8,-3.6 -8,-8V35c0,-4.4 3.6,-8 8,-8z" />
    <path
        android:fillColor="#F6F6F3"
        android:pathData="M62,27v10c0,2.2 1.8,4 4,4h8z" />
    <path
        android:fillColor="#FFE800"
        android:pathData="M51,45h6v18l6,-6 4,4 -13,13 -13,-13 4,-4 6,6z" />
</vector>
`;

  const icLauncherXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`;

  const gitignore = `*.iml
.gradle
/local.properties
/.idea
.DS_Store
/build
/app/build
*.jks
*.keystore
`;

  const readmeMd = `# ${appName} — Codemagic.io Android APK Project

This repository is pre-configured to compile a standalone Android \`.apk\` on **codemagic.io** with zero local Android Studio setup required.

## Build your APK on Codemagic.io

1. **Unzip & push to Git**:
   Extract this folder and push its contents to a new GitHub, GitLab, or Bitbucket repository.
   \`\`\`bash
   git init
   git add .
   git commit -m "Initial ${appName} Android app"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   \`\`\`
2. **Connect in Codemagic**:
   - Sign in at **https://codemagic.io** and click **Add application**.
   - Select your Git provider and choose the repository you pushed.
   - Codemagic automatically detects \`codemagic.yaml\` at the project root.
3. **Run the build**:
   - Start **${appName} Debug APK** (\`android-debug-apk\`) for an instant sideloadable \`.apk\` (no keystore needed).
   - Or upload a keystore named \`snapdrop_keystore\` under **Teams → Code signing identities → Android keystores** and run **${appName} Release APK (Signed)**.
4. **Download & install**:
   - When the build completes, download \`app-debug.apk\` (or \`app-release.apk\`) from the **Artifacts** tab on your Android phone and open it to install.

## What's Included for Zero-Error Cloud Builds

- \`codemagic.yaml\` — Automated JDK 17 + Android SDK setup, Gradle wrapper bootstrap, APK build, and artifact export.
- \`gradle.properties\` & \`gradle/wrapper/gradle-wrapper.properties\` — AndroidX and Gradle 8.7 pinned cleanly.
- Adaptive vector launcher icons (\`mipmap-anydpi-v26/ic_launcher.xml\`) and \`themes.xml\` so resource linking passes cleanly.
- \`app/build.gradle.kts\` — Auto-increments \`versionCode\` using Codemagic's \`PROJECT_BUILD_NUMBER\` and reads signing env vars when present.

## App Settings

- **App Name**: ${appName}
- **Package ID**: \`${pkg}\`
- **Version**: ${config.versionName}
- **Min Android SDK**: API ${config.minSdk}
- **Gallery Folder**: \`Pictures/${folderName}\`
- **Size Warning Limit**: ${maxKb} KB per sticker
- **Codemagic Instance**: \`${config.codemagicInstance}\`
`;

  return [
    {
      path: 'codemagic.yaml',
      language: 'yaml',
      label: 'codemagic.yaml',
      content: codemagicYaml,
    },
    {
      path: 'app/src/main/java/' + pkgPath + '/MainActivity.kt',
      language: 'kotlin',
      label: 'MainActivity.kt',
      content: mainActivityKt,
    },
    {
      path: 'app/src/main/java/' + pkgPath + '/StickerExporter.kt',
      language: 'kotlin',
      label: 'StickerExporter.kt',
      content: exporterKt,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      label: 'AndroidManifest.xml',
      content: manifestXml,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      label: 'app/build.gradle.kts',
      content: appGradle,
    },
    {
      path: 'build.gradle.kts',
      language: 'gradle',
      label: 'build.gradle.kts',
      content: rootGradle,
    },
    {
      path: 'settings.gradle.kts',
      language: 'gradle',
      label: 'settings.gradle.kts',
      content: settingsGradle,
    },
    {
      path: 'gradle.properties',
      language: 'properties',
      label: 'gradle.properties',
      content: gradleProperties,
    },
    {
      path: 'gradle/wrapper/gradle-wrapper.properties',
      language: 'properties',
      label: 'gradle-wrapper.properties',
      content: gradleWrapperProps,
    },
    {
      path: 'app/proguard-rules.pro',
      language: 'properties',
      label: 'proguard-rules.pro',
      content: proguardRules,
    },
    {
      path: 'app/src/main/res/xml/file_paths.xml',
      language: 'xml',
      label: 'file_paths.xml',
      content: filePathsXml,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      label: 'strings.xml',
      content: stringsXml,
    },
    {
      path: 'app/src/main/res/values/themes.xml',
      language: 'xml',
      label: 'themes.xml',
      content: themesXml,
    },
    {
      path: 'app/src/main/res/drawable/ic_launcher_background.xml',
      language: 'xml',
      label: 'ic_launcher_background.xml',
      content: icLauncherBg,
    },
    {
      path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
      language: 'xml',
      label: 'ic_launcher_foreground.xml',
      content: icLauncherFg,
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
      language: 'xml',
      label: 'ic_launcher.xml',
      content: icLauncherXml,
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
      language: 'xml',
      label: 'ic_launcher_round.xml',
      content: icLauncherXml,
    },
    {
      path: '.gitignore',
      language: 'properties',
      label: '.gitignore',
      content: gitignore,
    },
    {
      path: 'README.md',
      language: 'markdown',
      label: 'README.md',
      content: readmeMd,
    },
  ];
}

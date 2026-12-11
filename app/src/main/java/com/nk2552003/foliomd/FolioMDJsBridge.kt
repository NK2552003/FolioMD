package com.nk2552003.foliomd

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.URL
import java.nio.charset.StandardCharsets
import java.util.concurrent.Executors

class FolioMDJsBridge(
    private val activity: MainActivity,
    private val webView: WebView
) {
    companion object {
        private const val PREFS_NAME = "foliomd_native_prefs"
        private const val CHANNEL_REMINDERS = "foliomd_reminders"
        private const val CHANNEL_POMODORO = "foliomd_pomodoro"
        private const val CHANNEL_STUDY = "foliomd_study"
        private const val MAX_FETCH_BYTES = 5 * 1024 * 1024
        private const val MAX_SAVE_BYTES = 25 * 1024 * 1024
    }

    private val ioExecutor = Executors.newCachedThreadPool()
    private var activePrintWebView: WebView? = null

    fun ensureNotificationChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = activity.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val channels = listOf(
            NotificationChannel(
                CHANNEL_REMINDERS,
                "Reminders & Deadlines",
                NotificationManager.IMPORTANCE_HIGH
            ).apply { description = "Scheduled @remind alerts and study deadlines" },
            NotificationChannel(
                CHANNEL_POMODORO,
                "Pomodoro Focus Timer",
                NotificationManager.IMPORTANCE_HIGH
            ).apply { description = "Focus session completion and break alerts" },
            NotificationChannel(
                CHANNEL_STUDY,
                "Study & Wellness Alerts",
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply { description = "Daily step goals and study reminders" }
        )
        channels.forEach { nm.createNotificationChannel(it) }
    }

    @JavascriptInterface
    fun invoke(callId: String, method: String, argsJson: String) {
        val args = try {
            if (argsJson.isBlank()) JSONObject() else JSONObject(argsJson)
        } catch (_: Exception) {
            JSONObject()
        }

        when (method) {
            "checkPermissions" -> resolve(callId, buildPermissionsSnapshot())
            "requestNotificationPermission" -> handleRequestNotificationPermission(callId)
            "requestMotionPermission" -> handleRequestMotionPermission(callId)
            "requestStoragePermission" -> resolve(callId, JSONObject().put("status", "granted"))
            "openAppSettings" -> {
                openAppSettingsIntent()
                resolve(callId, JSONObject())
            }
            "openNotificationSettings" -> {
                openNotificationSettingsIntent()
                resolve(callId, JSONObject())
            }
            "showNotification" -> handleShowNotification(callId, args)
            "scheduleNotification" -> resolve(callId, JSONObject().put("scheduled", true))
            "cancelNotification" -> resolve(callId, JSONObject())
            "syncScheduledReminders" -> resolve(callId, JSONObject().put("scheduledCount", 0))
            "syncWidgetState" -> {
                val stateJson = args.optString("stateJson", "{}")
                activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString("widget_state", stateJson)
                    .apply()
                resolve(callId, JSONObject().put("synced", true))
            }
            "getWidgetSupport" -> resolve(
                callId,
                JSONObject()
                    .put("canPin", false)
                    .put("installed", JSONObject())
            )
            "pinWidget" -> resolve(callId, JSONObject().put("requested", false))
            "fetchTextUrl" -> handleFetchTextUrl(callId, args)
            "setSystemBarStyle" -> {
                val isDark = args.optBoolean("isDark", false)
                val bg = args.optString("backgroundColor", if (isDark) "#0B0D10" else "#FFFFFF")
                activity.applySystemBarStyle(isDark, bg)
                resolve(callId, JSONObject())
            }
            "saveFile" -> handleSaveFile(callId, args)
            "printHtml" -> handlePrintHtml(callId, args)
            "openExternalUrl" -> handleOpenExternalUrl(callId, args)
            "copyText" -> handleCopyText(callId, args)
            "consumePendingIntent" -> {
                val pending = activity.consumePendingIntentPayload()
                val res = JSONObject()
                res.put("intent", pending ?: JSONObject.NULL)
                resolve(callId, res)
            }
            "exitApp" -> {
                activity.runOnUiThread { activity.moveTaskToBack(true) }
                resolve(callId, JSONObject())
            }
            "getAppInfo" -> {
                val info = JSONObject()
                    .put("versionName", BuildConfig.VERSION_NAME)
                    .put("versionCode", BuildConfig.VERSION_CODE)
                    .put("packageName", activity.packageName)
                resolve(callId, info)
            }
            else -> resolve(callId, JSONObject())
        }
    }

    private fun resolve(callId: String, payload: JSONObject) {
        val idQuoted = JSONObject.quote(callId)
        val bodyQuoted = JSONObject.quote(payload.toString())
        activity.runOnUiThread {
            webView.evaluateJavascript(
                "window.__folioResolve && window.__folioResolve($idQuoted, true, $bodyQuoted);",
                null
            )
        }
    }

    private fun reject(callId: String, errorMessage: String) {
        val idQuoted = JSONObject.quote(callId)
        val errQuoted = JSONObject.quote(JSONObject().put("error", errorMessage).toString())
        activity.runOnUiThread {
            webView.evaluateJavascript(
                "window.__folioResolve && window.__folioResolve($idQuoted, false, $errQuoted);",
                null
            )
        }
    }

    private fun hasAccelerometer(): Boolean {
        val sm = activity.getSystemService(Context.SENSOR_SERVICE) as? SensorManager ?: return false
        return sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) != null ||
            sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null
    }

    private fun buildPermissionsSnapshot(): JSONObject {
        val notifStatus = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (activity.isPermissionGranted(Manifest.permission.POST_NOTIFICATIONS)) "granted" else "prompt"
        } else {
            if (NotificationManagerCompat.from(activity).areNotificationsEnabled()) "granted" else "denied"
        }

        val motionStatus = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            if (activity.isPermissionGranted(Manifest.permission.ACTIVITY_RECOGNITION)) "granted" else "prompt"
        } else {
            "granted"
        }

        return JSONObject()
            .put("notifications", notifStatus)
            .put("storage", "granted")
            .put("motion", motionStatus)
            .put("hasAccelerometer", hasAccelerometer())
    }

    private fun handleRequestNotificationPermission(callId: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            val enabled = NotificationManagerCompat.from(activity).areNotificationsEnabled()
            resolve(callId, JSONObject().put("status", if (enabled) "granted" else "denied"))
            return
        }
        if (activity.isPermissionGranted(Manifest.permission.POST_NOTIFICATIONS)) {
            resolve(callId, JSONObject().put("status", "granted"))
            return
        }
        activity.requestPermissionsAsync(arrayOf(Manifest.permission.POST_NOTIFICATIONS)) { grants ->
            val granted = grants[Manifest.permission.POST_NOTIFICATIONS] == true
            resolve(callId, JSONObject().put("status", if (granted) "granted" else "denied"))
        }
    }

    private fun handleRequestMotionPermission(callId: String) {
        val accel = hasAccelerometer()
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            resolve(callId, JSONObject().put("status", "granted").put("hasAccelerometer", accel))
            return
        }
        if (activity.isPermissionGranted(Manifest.permission.ACTIVITY_RECOGNITION)) {
            resolve(callId, JSONObject().put("status", "granted").put("hasAccelerometer", accel))
            return
        }
        activity.requestPermissionsAsync(arrayOf(Manifest.permission.ACTIVITY_RECOGNITION)) { grants ->
            val granted = grants[Manifest.permission.ACTIVITY_RECOGNITION] == true
            resolve(
                callId,
                JSONObject()
                    .put("status", if (granted) "granted" else "denied")
                    .put("hasAccelerometer", accel)
            )
        }
    }

    private fun openAppSettingsIntent() {
        activity.runOnUiThread {
            try {
                val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                    data = Uri.fromParts("package", activity.packageName, null)
                }
                activity.startActivity(intent)
            } catch (_: Exception) {
                // ignore
            }
        }
    }

    private fun openNotificationSettingsIntent() {
        activity.runOnUiThread {
            try {
                val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                        putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName)
                    }
                } else {
                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                        data = Uri.fromParts("package", activity.packageName, null)
                    }
                }
                activity.startActivity(intent)
            } catch (_: Exception) {
                // ignore
            }
        }
    }

    private fun handleShowNotification(callId: String, args: JSONObject) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            resolve(callId, JSONObject().put("shown", false))
            return
        }
        val title = args.optString("title", "FolioMD").take(140)
        val body = args.optString("body", "").take(400)
        val channelId = when (args.optString("channel", "study")) {
            "reminders" -> CHANNEL_REMINDERS
            "pomodoro" -> CHANNEL_POMODORO
            else -> CHANNEL_STUDY
        }
        val deepLink = args.optString("deepLink", "editor").take(64)

        val tapIntent = Intent(Intent.ACTION_VIEW, Uri.parse("foliomd://$deepLink")).apply {
            setPackage(activity.packageName)
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pending = PendingIntent.getActivity(
            activity,
            (System.currentTimeMillis() % 100000).toInt(),
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(activity, channelId)
            .setSmallIcon(R.drawable.ic_stat_foliomd)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setContentIntent(pending)
            .build()

        try {
            NotificationManagerCompat.from(activity)
                .notify((System.currentTimeMillis() % Int.MAX_VALUE).toInt(), notif)
            resolve(callId, JSONObject().put("shown", true))
        } catch (_: SecurityException) {
            resolve(callId, JSONObject().put("shown", false))
        }
    }

    private fun handleCopyText(callId: String, args: JSONObject) {
        val text = args.optString("text", "")
        activity.runOnUiThread {
            val cm = activity.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
            cm?.setPrimaryClip(ClipData.newPlainText("FolioMD", text))
            resolve(callId, JSONObject().put("copied", cm != null))
        }
    }

    private fun handleOpenExternalUrl(callId: String, args: JSONObject) {
        val raw = args.optString("url", "").trim()
        val uri = try { Uri.parse(raw) } catch (_: Exception) { null }
        val scheme = uri?.scheme?.lowercase()
        if (uri == null || (scheme != "https" && scheme != "http" && scheme != "mailto" && scheme != "tel")) {
            reject(callId, "Blocked unsupported URL protocol")
            return
        }
        activity.runOnUiThread {
            try {
                activity.startActivity(Intent(Intent.ACTION_VIEW, uri))
                resolve(callId, JSONObject())
            } catch (ex: Exception) {
                reject(callId, ex.message ?: "Unable to open URL")
            }
        }
    }

    private fun handleFetchTextUrl(callId: String, args: JSONObject) {
        val rawUrl = args.optString("url", "").trim()
        ioExecutor.execute {
            try {
                val parsed = URL(rawUrl)
                if (!"https".equals(parsed.protocol, ignoreCase = true)) {
                    resolve(
                        callId,
                        JSONObject().put("ok", false).put("error", "Only HTTPS URLs are permitted.")
                    )
                    return@execute
                }
                if (isBlockedHost(parsed.host)) {
                    resolve(
                        callId,
                        JSONObject().put("ok", false).put("error", "Private or local network hosts are blocked.")
                    )
                    return@execute
                }

                val conn = (parsed.openConnection() as HttpURLConnection).apply {
                    instanceFollowRedirects = false
                    connectTimeout = 10_000
                    readTimeout = 15_000
                    requestMethod = "GET"
                    setRequestProperty("Accept", "text/markdown, text/plain, */*;q=0.5")
                    setRequestProperty("User-Agent", "FolioMD/${BuildConfig.VERSION_NAME}")
                }
                val code = conn.responseCode
                if (code !in 200..299) {
                    conn.disconnect()
                    resolve(
                        callId,
                        JSONObject()
                            .put("ok", false)
                            .put("status", code)
                            .put("error", "HTTP $code")
                    )
                    return@execute
                }
                val out = ByteArrayOutputStream()
                conn.inputStream.use { input ->
                    val buf = ByteArray(8192)
                    var total = 0
                    while (true) {
                        val read = input.read(buf)
                        if (read <= 0) break
                        total += read
                        if (total > MAX_FETCH_BYTES) {
                            conn.disconnect()
                            resolve(
                                callId,
                                JSONObject().put("ok", false).put("error", "Remote file exceeds 5 MB limit.")
                            )
                            return@execute
                        }
                        out.write(buf, 0, read)
                    }
                }
                conn.disconnect()
                resolve(
                    callId,
                    JSONObject()
                        .put("ok", true)
                        .put("status", code)
                        .put("text", out.toString(StandardCharsets.UTF_8.name()))
                )
            } catch (ex: Exception) {
                resolve(
                    callId,
                    JSONObject().put("ok", false).put("error", ex.message ?: "Fetch failed")
                )
            }
        }
    }

    private fun isBlockedHost(host: String?): Boolean {
        if (host.isNullOrBlank()) return true
        val lower = host.lowercase()
        if (lower == "localhost" || lower.endsWith(".local") || lower.endsWith(".internal")) return true
        return try {
            val addrs = InetAddress.getAllByName(host)
            addrs.any { addr ->
                addr.isAnyLocalAddress ||
                    addr.isLoopbackAddress ||
                    addr.isLinkLocalAddress ||
                    addr.isSiteLocalAddress ||
                    addr.isMulticastAddress
            }
        } catch (_: Exception) {
            true
        }
    }

    private fun handleSaveFile(callId: String, args: JSONObject) {
        val base64 = args.optString("base64", "")
        val rawName = args.optString("fileName", "export.md")
        val mimeType = args.optString("mimeType", "application/octet-stream")
        val share = args.optBoolean("share", false)

        val safeName = rawName.replace(Regex("[^a-zA-Z0-9._ -]"), "_").ifBlank { "export.md" }.take(120)

        ioExecutor.execute {
            try {
                val bytes = Base64.decode(base64, Base64.DEFAULT)
                if (bytes.size > MAX_SAVE_BYTES) {
                    reject(callId, "File exceeds 25 MB export limit")
                    return@execute
                }
                if (share) {
                    val sharedDir = File(activity.cacheDir, "shared").apply { mkdirs() }
                    val outFile = File(sharedDir, safeName)
                    FileOutputStream(outFile).use { it.write(bytes) }
                    val uri = FileProvider.getUriForFile(
                        activity,
                        "${activity.packageName}.fileprovider",
                        outFile
                    )
                    activity.runOnUiThread {
                        val sendIntent = Intent(Intent.ACTION_SEND).apply {
                            type = mimeType
                            putExtra(Intent.EXTRA_STREAM, uri)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        }
                        activity.startActivity(Intent.createChooser(sendIntent, "Share $safeName"))
                    }
                    resolve(
                        callId,
                        JSONObject().put("saved", true).put("uri", uri.toString())
                    )
                    return@execute
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val values = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                        put(MediaStore.Downloads.MIME_TYPE, mimeType)
                        put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/FolioMD")
                    }
                    val uri = activity.contentResolver.insert(
                        MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                        values
                    ) ?: throw IllegalStateException("Could not create MediaStore entry")
                    activity.contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                    resolve(
                        callId,
                        JSONObject()
                            .put("saved", true)
                            .put("path", "Downloads/FolioMD/$safeName")
                            .put("uri", uri.toString())
                    )
                } else {
                    val dir = File(activity.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS), "FolioMD").apply {
                        mkdirs()
                    }
                    val outFile = File(dir, safeName)
                    FileOutputStream(outFile).use { it.write(bytes) }
                    resolve(
                        callId,
                        JSONObject()
                            .put("saved", true)
                            .put("path", outFile.absolutePath)
                    )
                }
            } catch (ex: Exception) {
                reject(callId, ex.message ?: "Failed to save file")
            }
        }
    }

    private fun handlePrintHtml(callId: String, args: JSONObject) {
        val html = args.optString("html", "")
        val title = args.optString("title", "FolioMD Document").take(100)
        activity.runOnUiThread {
            try {
                val printWebView = WebView(activity).apply {
                    settings.javaScriptEnabled = false
                    settings.allowFileAccess = false
                    settings.allowContentAccess = false
                    settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
                        override fun onPageFinished(view: WebView, url: String?) {
                            val pm = activity.getSystemService(Context.PRINT_SERVICE) as? PrintManager
                            if (pm != null) {
                                val adapter = view.createPrintDocumentAdapter(title)
                                pm.print(title, adapter, PrintAttributes.Builder().build())
                            }
                            activePrintWebView = null
                        }
                    }
                }
                activePrintWebView = printWebView
                printWebView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
                resolve(callId, JSONObject().put("started", true))
            } catch (ex: Exception) {
                reject(callId, ex.message ?: "Print failed")
            }
        }
    }
}

package com.nk2552003.foliomd

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.OpenableColumns
import android.view.View
import android.view.ViewGroup
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.InputStream
import java.nio.charset.StandardCharsets

class MainActivity : AppCompatActivity() {

    companion object {
        private const val APP_HOST = "foliomd.app"
        private const val APP_URL = "https://$APP_HOST/"
        private const val MAX_IMPORT_BYTES = 10 * 1024 * 1024 // 10 MB

        private val CAPACITOR_SHIM_SCRIPT = """
            <script>
            (function () {
              if (window.Capacitor && window.Capacitor.__folioHost) return;
              var pending = Object.create(null);
              var seq = 0;
              window.__folioResolve = function (id, ok, payloadJson) {
                var entry = pending[id];
                if (!entry) return;
                delete pending[id];
                try {
                  var parsed = payloadJson ? JSON.parse(payloadJson) : undefined;
                  if (ok) entry.resolve(parsed);
                  else entry.reject(new Error((parsed && parsed.error) || 'Native call failed'));
                } catch (e) {
                  if (ok) entry.resolve(undefined);
                  else entry.reject(e);
                }
              };
              function callNative(method, args) {
                return new Promise(function (resolve, reject) {
                  var host = window.__FolioMDNativeHost;
                  if (!host || typeof host.invoke !== 'function') {
                    reject(new Error('Native host unavailable'));
                    return;
                  }
                  var id = 'c' + (++seq);
                  pending[id] = { resolve: resolve, reject: reject };
                  try {
                    host.invoke(id, method, JSON.stringify(args || {}));
                  } catch (err) {
                    delete pending[id];
                    reject(err);
                  }
                });
              }
              var plugin = new Proxy({}, {
                get: function (_target, prop) {
                  if (typeof prop !== 'string') return undefined;
                  return function (args) { return callNative(prop, args); };
                }
              });
              window.Capacitor = {
                __folioHost: true,
                isNativePlatform: function () { return true; },
                getPlatform: function () { return 'android'; },
                Plugins: {
                  FolioMDNative: plugin,
                  SystemBars: {
                    setStyle: function (opts) {
                      var isDark = opts && opts.style === 'DARK';
                      return callNative('setSystemBarStyle', {
                        isDark: isDark,
                        backgroundColor: isDark ? '#0B0D10' : '#FFFFFF'
                      });
                    }
                  }
                }
              };
            })();
            </script>
        """.trimIndent()
    }

    private lateinit var webView: WebView
    private lateinit var jsBridge: FolioMDJsBridge
    private lateinit var fileChooserLauncher: ActivityResultLauncher<Intent>
    private lateinit var permissionLauncher: ActivityResultLauncher<Array<String>>

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingIntentPayload: JSONObject? = null
    private var pendingPermCallback: ((Map<String, Boolean>) -> Unit)? = null

    private var insetTopDp = 0f
    private var insetBottomDp = 0f
    private var insetLeftDp = 0f
    private var insetRightDp = 0f
    private var isPageLoaded = false
    private var splashReady = false
    private val mainHandler = Handler(Looper.getMainLooper())

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        val systemSplash = installSplashScreen()
        systemSplash.setKeepOnScreenCondition { !splashReady }
        systemSplash.setOnExitAnimationListener { splashViewProvider ->
            splashViewProvider.view.animate()
                .alpha(0f)
                .setDuration(220L)
                .withEndAction { splashViewProvider.remove() }
                .start()
        }
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        fileChooserLauncher = registerForActivityResult(
            ActivityResultContracts.StartActivityForResult()
        ) { result ->
            val callback = filePathCallback
            filePathCallback = null
            if (callback == null) return@registerForActivityResult
            if (result.resultCode != Activity.RESULT_OK || result.data == null) {
                callback.onReceiveValue(null)
                return@registerForActivityResult
            }
            val data = result.data!!
            val uris = mutableListOf<Uri>()
            val clip = data.clipData
            if (clip != null) {
                for (i in 0 until clip.itemCount) {
                    clip.getItemAt(i).uri?.let { uris.add(it) }
                }
            } else {
                data.data?.let { uris.add(it) }
            }
            callback.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
        }

        permissionLauncher = registerForActivityResult(
            ActivityResultContracts.RequestMultiplePermissions()
        ) { grants ->
            val cb = pendingPermCallback
            pendingPermCallback = null
            cb?.invoke(grants)
        }

        val root = FrameLayout(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            val nightMode = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
                Configuration.UI_MODE_NIGHT_YES
            setBackgroundColor(if (nightMode) Color.parseColor("#0B0D10") else Color.WHITE)
        }

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.TRANSPARENT)
            overScrollMode = WebView.OVER_SCROLL_NEVER
        }
        root.addView(webView)
        setContentView(root)

        configureSystemBarsInitial()
        setupInsetsListener(root)

        jsBridge = FolioMDJsBridge(this, webView)
        jsBridge.ensureNotificationChannels()

        configureWebView()
        setupBackNavigation()
        captureIncomingIntent(intent, dispatchToJs = false)

        // Failsafe release so single system splash never hangs
        mainHandler.postDelayed({ splashReady = true }, 1400L)
        webView.loadUrl(APP_URL)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        captureIncomingIntent(intent, dispatchToJs = true)
    }

    override fun onDestroy() {
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        webView.removeJavascriptInterface("__FolioMDNativeHost")
        webView.stopLoading()
        webView.destroy()
        super.onDestroy()
    }

    fun requestPermissionsAsync(
        permissions: Array<String>,
        onResult: (Map<String, Boolean>) -> Unit
    ) {
        runOnUiThread {
            pendingPermCallback = onResult
            permissionLauncher.launch(permissions)
        }
    }

    fun consumePendingIntentPayload(): JSONObject? {
        val current = pendingIntentPayload
        pendingIntentPayload = null
        return current
    }

    fun applySystemBarStyle(isDark: Boolean, bgColorHex: String) {
        runOnUiThread {
            val controller = WindowInsetsControllerCompat(window, window.decorView)
            controller.isAppearanceLightStatusBars = !isDark
            controller.isAppearanceLightNavigationBars = !isDark
            try {
                window.decorView.setBackgroundColor(Color.parseColor(bgColorHex))
            } catch (_: Exception) {
                // ignore malformed hex
            }
        }
    }

    private fun configureSystemBarsInitial() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        // Start with light-on-dark system bar icons so they stay crisp over the Obsidian splash screen;
        // FolioMD web app immediately updates bar style to user's Light/Dark preference once loaded.
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = false
        controller.isAppearanceLightNavigationBars = false
    }

    private fun setupInsetsListener(root: FrameLayout) {
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, windowInsets ->
            val sysBars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime())
            val density = resources.displayMetrics.density.coerceAtLeast(1f)

            insetTopDp = sysBars.top / density
            insetBottomDp = sysBars.bottom / density
            insetLeftDp = sysBars.left / density
            insetRightDp = sysBars.right / density

            // Apply IME bottom padding directly on root so visualViewport & adjustResize stay crisp
            val imeBottom = if (ime.bottom > 0) ime.bottom else 0
            view.setPadding(0, 0, 0, imeBottom)

            if (isPageLoaded) {
                pushSafeAreaInsetsToWeb()
            }
            windowInsets
        }
        ViewCompat.requestApplyInsets(root)
    }

    private fun pushSafeAreaInsetsToWeb() {
        val js = """
            (function(){
              var r = document.documentElement;
              if (!r) return;
              r.style.setProperty('--sat', '${"%.1f".format(insetTopDp)}px');
              r.style.setProperty('--sab', '${"%.1f".format(insetBottomDp)}px');
              r.style.setProperty('--sal', '${"%.1f".format(insetLeftDp)}px');
              r.style.setProperty('--sar', '${"%.1f".format(insetRightDp)}px');
            })();
        """.trimIndent()
        webView.evaluateJavascript(js, null)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        settings.mediaPlaybackRequiresUserGesture = false
        settings.setSupportMultipleWindows(false)
        settings.loadWithOverviewMode = true
        settings.useWideViewPort = true
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.safeBrowsingEnabled = true
            webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
        }

        webView.addJavascriptInterface(jsBridge, "__FolioMDNativeHost")

        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain(APP_HOST)
            .addPathHandler("/", PublicAssetsPathHandler())
            .build()

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                val uri = request.url
                if (APP_HOST.equals(uri.host, ignoreCase = true)) {
                    return assetLoader.shouldInterceptRequest(uri)
                }
                return null
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val uri = request.url ?: return false
                if (APP_HOST.equals(uri.host, ignoreCase = true)) {
                    return false
                }
                val scheme = uri.scheme?.lowercase() ?: return true
                if (scheme == "http" || scheme == "https" || scheme == "mailto" || scheme == "tel") {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    } catch (_: Exception) {
                        // ignore if no browser handles it
                    }
                }
                return true
            }

            override fun onPageFinished(view: WebView, url: String?) {
                super.onPageFinished(view, url)
                isPageLoaded = true
                pushSafeAreaInsetsToWeb()
                mainHandler.postDelayed({ splashReady = true }, 90L)
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    val acceptTypes = fileChooserParams?.acceptTypes
                        ?.filter { it.isNotBlank() }
                        ?.toTypedArray()
                    type = if (acceptTypes != null && acceptTypes.size == 1 && acceptTypes[0].contains("/")) {
                        acceptTypes[0]
                    } else {
                        "*/*"
                    }
                    if (acceptTypes != null && acceptTypes.size > 1) {
                        val validMimes = acceptTypes.filter { it.contains("/") }.toTypedArray()
                        if (validMimes.isNotEmpty()) {
                            putExtra(Intent.EXTRA_MIME_TYPES, validMimes)
                        }
                    }
                    if (fileChooserParams?.mode == FileChooserParams.MODE_OPEN_MULTIPLE) {
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                    }
                }
                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = null
                    false
                }
            }
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('foliomd:back'));",
                    null
                )
            }
        })
    }

    private fun captureIncomingIntent(intent: Intent?, dispatchToJs: Boolean) {
        if (intent == null) return
        val action = intent.action ?: return
        val payload = JSONObject()

        when (action) {
            Intent.ACTION_VIEW -> {
                val data = intent.data ?: return
                if ("foliomd".equals(data.scheme, ignoreCase = true)) {
                    val route = data.host?.takeIf { it.isNotBlank() }
                        ?: data.path?.trim('/')?.takeIf { it.isNotBlank() }
                        ?: "editor"
                    payload.put("type", "deeplink")
                    payload.put("route", route)
                    data.getQueryParameter("param")?.let { payload.put("param", it) }
                } else {
                    val content = readContentUriText(data) ?: return
                    payload.put("type", "file")
                    payload.put("fileName", resolveDisplayName(data))
                    payload.put("mimeType", intent.type ?: "text/markdown")
                    payload.put("content", content)
                }
            }

            Intent.ACTION_SEND -> {
                val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)
                val sharedSubject = intent.getStringExtra(Intent.EXTRA_SUBJECT)
                if (!sharedText.isNullOrBlank()) {
                    payload.put("type", "share")
                    payload.put("title", sharedSubject ?: "")
                    payload.put("content", sharedText)
                } else {
                    val streamUri = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                    } else {
                        @Suppress("DEPRECATION")
                        intent.getParcelableExtra(Intent.EXTRA_STREAM)
                    } ?: return
                    val content = readContentUriText(streamUri) ?: return
                    payload.put("type", "file")
                    payload.put("fileName", resolveDisplayName(streamUri))
                    payload.put("mimeType", intent.type ?: "text/markdown")
                    payload.put("content", content)
                }
            }

            else -> return
        }

        if (payload.length() == 0) return
        pendingIntentPayload = payload

        if (dispatchToJs && isPageLoaded) {
            val quoted = JSONObject.quote(payload.toString())
            webView.post {
                webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('foliomd:intent', { detail: JSON.parse($quoted) }));",
                    null
                )
            }
        }
    }

    private fun readContentUriText(uri: Uri): String? {
        if (!"content".equals(uri.scheme, ignoreCase = true)) return null
        return try {
            contentResolver.openInputStream(uri)?.use { input ->
                val out = java.io.ByteArrayOutputStream()
                val buf = ByteArray(8192)
                var total = 0
                while (true) {
                    val read = input.read(buf)
                    if (read <= 0) break
                    total += read
                    if (total > MAX_IMPORT_BYTES) return null
                    out.write(buf, 0, read)
                }
                out.toString(StandardCharsets.UTF_8.name())
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun resolveDisplayName(uri: Uri): String {
        try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val name = cursor.getString(0)
                    if (!name.isNullOrBlank()) return name
                }
            }
        } catch (_: Exception) {
            // fallback below
        }
        return uri.lastPathSegment?.substringAfterLast('/')?.ifBlank { "Imported Note.md" }
            ?: "Imported Note.md"
    }

    private inner class PublicAssetsPathHandler : WebViewAssetLoader.PathHandler {
        override fun handle(path: String): WebResourceResponse? {
            val clean = path.trimStart('/').ifEmpty { "index.html" }
            if (clean.contains("..") || clean.contains("\\")) {
                return WebResourceResponse("text/plain", "utf-8", 400, "Bad Request", emptyMap(), ByteArrayInputStream(ByteArray(0)))
            }
            val assetPath = "public/$clean"
            return try {
                val rawStream: InputStream = assets.open(assetPath)
                if (clean == "index.html") {
                    val html = rawStream.use { it.readBytes().toString(StandardCharsets.UTF_8) }
                    val injected = if (html.contains("<head>")) {
                        html.replaceFirst("<head>", "<head>\n$CAPACITOR_SHIM_SCRIPT")
                    } else {
                        "$CAPACITOR_SHIM_SCRIPT\n$html"
                    }
                    WebResourceResponse(
                        "text/html",
                        "utf-8",
                        ByteArrayInputStream(injected.toByteArray(StandardCharsets.UTF_8))
                    )
                } else {
                    val mime = guessMimeType(clean)
                    val encoding = if (mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("svg")) {
                        "utf-8"
                    } else {
                        null
                    }
                    WebResourceResponse(mime, encoding, rawStream)
                }
            } catch (_: Exception) {
                // SPA fallback for client-side routes without file extension
                if (!clean.contains(".")) {
                    try {
                        val html = assets.open("public/index.html").use {
                            it.readBytes().toString(StandardCharsets.UTF_8)
                        }
                        val injected = html.replaceFirst("<head>", "<head>\n$CAPACITOR_SHIM_SCRIPT")
                        WebResourceResponse(
                            "text/html",
                            "utf-8",
                            ByteArrayInputStream(injected.toByteArray(StandardCharsets.UTF_8))
                        )
                    } catch (_: Exception) {
                        null
                    }
                } else {
                    null
                }
            }
        }

        private fun guessMimeType(filePath: String): String {
            return when (filePath.substringAfterLast('.', "").lowercase()) {
                "html", "htm" -> "text/html"
                "js", "mjs" -> "application/javascript"
                "css" -> "text/css"
                "json" -> "application/json"
                "webmanifest" -> "application/manifest+json"
                "svg" -> "image/svg+xml"
                "png" -> "image/png"
                "jpg", "jpeg" -> "image/jpeg"
                "webp" -> "image/webp"
                "gif" -> "image/gif"
                "ico" -> "image/x-icon"
                "woff" -> "font/woff"
                "woff2" -> "font/woff2"
                "ttf" -> "font/ttf"
                "wasm" -> "application/wasm"
                "txt", "md" -> "text/plain"
                else -> "application/octet-stream"
            }
        }
    }

    fun isPermissionGranted(permission: String): Boolean {
        return ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED
    }
}

# Keep WebView JavascriptInterface methods intact for FolioMD native bridge
-keepclassmembers class com.nk2552003.foliomd.FolioMDJsBridge {
    @android.webkit.JavascriptInterface <methods>;
}

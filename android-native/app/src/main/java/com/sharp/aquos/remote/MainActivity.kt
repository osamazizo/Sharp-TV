package com.sharp.aquos.remote

import android.content.Context
import android.hardware.ConsumerIrManager
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONArray

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var irManager: ConsumerIrManager? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        irManager = getSystemService(Context.CONSUMER_IR_SERVICE) as? ConsumerIrManager

        webView = WebView(this)
        setContentView(webView)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            allowFileAccess = true
        }

        // Exposes window.AndroidIR to the React remote app
        webView.addJavascriptInterface(AndroidIrBridge(irManager), "AndroidIR")
        webView.webViewClient = WebViewClient()

        // Loads bundled dist/ web assets copied into app/src/main/assets/public/
        webView.loadUrl("file:///android_asset/public/index.html")
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    class AndroidIrBridge(private val ir: ConsumerIrManager?) {

        @JavascriptInterface
        fun hasIrEmitter(): Boolean {
            return try {
                ir?.hasIrEmitter() == true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun transmit(frequencyHz: Int, patternJson: String): Boolean {
            val manager = ir ?: return false
            if (!manager.hasIrEmitter()) return false

            return try {
                val arr = JSONArray(patternJson)
                val pattern = IntArray(arr.length()) { i -> arr.getInt(i) }
                if (pattern.isEmpty()) return false
                manager.transmit(frequencyHz, pattern)
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun getDeviceInfo(): String {
            return "${Build.MANUFACTURER} ${Build.MODEL} (SDK ${Build.VERSION.SDK_INT})"
        }
    }
}

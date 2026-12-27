package com.jptv.mobile

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.backhandler.BackHandler
import androidx.compose.ui.window.ComposeUIViewController
import com.jptv.mobile.player.IosVideoPlayer
import com.jptv.mobile.player.VideoPlayer
import com.jptv.mobile.ui.App
import com.jptv.mobile.ui.PairLinks
import platform.Foundation.NSUserDefaults
import platform.UIKit.UIApplication
import platform.UIKit.UIUserInterfaceStyle
import platform.UIKit.UIViewController
import platform.UIKit.UIWindow
import platform.UIKit.UIWindowScene

private object IosPlatform : Platform {
    override fun readSaved(): String? {
        val saved = NSUserDefaults.standardUserDefaults
        // Saved under the app's old name: moved once, so playlists and favorites stay.
        saved.stringForKey("zoooz")?.let { old ->
            if (saved.stringForKey("jptv") == null) saved.setObject(old, forKey = "jptv")
            saved.removeObjectForKey("zoooz")
        }
        return saved.stringForKey("jptv")
    }

    override fun writeSaved(text: String) {
        NSUserDefaults.standardUserDefaults.setObject(text, forKey = "jptv")
    }

    override fun createPlayer(): VideoPlayer = IosVideoPlayer()
}

/** The screen the iPhone app shows. */
fun MainViewController(): UIViewController = ComposeUIViewController { App(IosPlatform) }

/** The link in the TV's QR code, scanned with the iPhone's camera. */
fun openLink(url: String) {
    PairLinks.pending = url
}

/** iPhones have no Back button. Every screen has its own, and swiping from the edge does the same. */
@OptIn(ExperimentalComposeUiApi::class)
@Composable
actual fun SystemBack(enabled: Boolean, onBack: () -> Unit) = BackHandler(enabled, onBack)

/** On an iPhone, tabs have nothing to go back to. The swipe there belongs to a website's own pages. */
@Composable
actual fun TabBack(enabled: Boolean, onBack: () -> Unit) {
}

/** The window's style also sets the keyboard to match. */
@Composable
actual fun StatusBarIcons(lightPage: Boolean) {
    LaunchedEffect(lightPage) {
        val style = if (lightPage) UIUserInterfaceStyle.UIUserInterfaceStyleLight else UIUserInterfaceStyle.UIUserInterfaceStyleDark
        UIApplication.sharedApplication.connectedScenes.filterIsInstance<UIWindowScene>()
            .flatMap { it.windows }.filterIsInstance<UIWindow>()
            .forEach { it.overrideUserInterfaceStyle = style }
    }
}

/** Gets the text of the QR code the camera read. */
interface QrResult {
    fun found(text: String)
}

/** The camera screen is written in Swift, with the iPhone's own camera code. It registers itself here at start. */
interface QrScanner {
    fun scan(prompt: String, denied: String, result: QrResult)
}

object QrScanners {
    var scanner: QrScanner? = null
}

@Composable
actual fun rememberQrScanner(prompt: String, denied: String, onScanned: (String) -> Unit): () -> Unit {
    val latest by rememberUpdatedState(onScanned)
    return remember(prompt, denied) {
        val start: () -> Unit = {
            QrScanners.scanner?.scan(prompt, denied, object : QrResult {
                override fun found(text: String) = latest(text)
            })
        }
        start
    }
}

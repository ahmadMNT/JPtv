@file:OptIn(ExperimentalForeignApi::class)

package com.zoooz.mobile.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.UIKitInteropInteractionMode
import androidx.compose.ui.viewinterop.UIKitInteropProperties
import androidx.compose.ui.viewinterop.UIKitView
import com.zoooz.mobile.player.Orientation
import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.cinterop.readValue
import kotlinx.coroutines.delay
import platform.CoreGraphics.CGRectZero
import platform.Foundation.NSURL
import platform.Foundation.NSURLRequest
import platform.UIKit.UIColor
import platform.WebKit.WKContentRuleListStore
import platform.WebKit.WKFullscreenState
import platform.WebKit.WKNavigationAction
import platform.WebKit.WKNavigationActionPolicy
import platform.WebKit.WKNavigationDelegateProtocol
import platform.WebKit.WKUIDelegateProtocol
import platform.WebKit.WKUserScript
import platform.WebKit.WKUserScriptInjectionTime
import platform.WebKit.WKWebView
import platform.WebKit.WKWebViewConfiguration
import platform.WebKit.WKWindowFeatures
import platform.WebKit.javaScriptEnabled
import platform.darwin.NSObject

/** Keeps everything in this one page. */
private class PageRules : NSObject(), WKNavigationDelegateProtocol, WKUIDelegateProtocol {
    override fun webView(webView: WKWebView, decidePolicyForNavigationAction: WKNavigationAction, decisionHandler: (WKNavigationActionPolicy) -> Unit) {
        val url = decidePolicyForNavigationAction.request.URL?.absoluteString.orEmpty()
        decisionHandler(
            if (opensInPage(url)) WKNavigationActionPolicy.WKNavigationActionPolicyAllow
            else WKNavigationActionPolicy.WKNavigationActionPolicyCancel,
        )
    }

    /** A link that asks for a new window. */
    override fun webView(
        webView: WKWebView,
        createWebViewWithConfiguration: WKWebViewConfiguration,
        forNavigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures,
    ): WKWebView? {
        webView.loadRequest(forNavigationAction.request)
        return null
    }
}

/** The ad servers as rules for WebKit, which then doesn't even ask them. */
private fun blockList(hosts: List<String>) = hosts.joinToString(",", "[", "]") { host ->
    val name = host.replace(".", "\\\\.")
    """{"trigger":{"url-filter":"^https?://([^/]+\\.)?$name[:/]","load-type":["third-party"]},"action":{"type":"block"}}"""
}

private fun webView(url: String, script: String, adHosts: List<String>, rules: PageRules): WKWebView {
    val configuration = WKWebViewConfiguration().apply {
        allowsInlineMediaPlayback = true
        preferences.elementFullscreenEnabled = true
        // Without this Google takes the page for an unknown browser and refuses signing in.
        applicationNameForUserAgent = "Version/18.5 Mobile/15E148 Safari/604.1"
        userContentController.addUserScript(
            WKUserScript(script, WKUserScriptInjectionTime.WKUserScriptInjectionTimeAtDocumentStart, forMainFrameOnly = false),
        )
    }
    return WKWebView(CGRectZero.readValue(), configuration).apply {
        navigationDelegate = rules
        UIDelegate = rules
        // iPhones have no Back button: swiping from the edge goes back.
        allowsBackForwardNavigationGestures = true
        backgroundColor = UIColor.blackColor
        val open = { loadRequest(NSURLRequest(NSURL(string = url))) }
        val store = WKContentRuleListStore.defaultStore()
        if (adHosts.isEmpty() || store == null) open()
        else store.compileContentRuleListForIdentifier("ads", blockList(adHosts)) { list, _ ->
            // Without the list the script still keeps most of them out.
            if (list != null) configuration.userContentController.addContentRuleList(list)
            open()
        }
    }
}

@OptIn(ExperimentalComposeUiApi::class)
@Composable
actual fun WebPage(url: String, script: String, adHosts: List<String>, modifier: Modifier, history: WebHistory, onLeave: () -> Unit) {
    val rules = remember { PageRules() }
    val web = remember { webView(url, script, adHosts, rules) }
    UIKitView(
        factory = { web },
        modifier = modifier,
        // The page scrolls and pinches by itself.
        properties = UIKitInteropProperties(interactionMode = UIKitInteropInteractionMode.NonCooperative),
    )
    // Watches for earlier pages to go back to. Also, the app stays upright, but a video in full screen turns sideways.
    LaunchedEffect(web) {
        history.goBack = { web.goBack() }
        var wide = false
        while (true) {
            delay(250)
            history.canGoBack = web.canGoBack
            val full = web.fullscreenState == WKFullscreenState.WKFullscreenStateInFullscreen
            if (full != wide) {
                wide = full
                Orientation.turn(full)
            }
        }
    }
    DisposableEffect(web) {
        onDispose {
            web.stopLoading()
            web.loadHTMLString("", baseURL = null)
            if (Orientation.landscape) Orientation.turn(false)
        }
    }
}

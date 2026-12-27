package com.zoooz.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.view.KeyEvent;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;

/**
 * YouTube's TV site, or a page the viewer added as a tab, with youtube.js running in it to take the ads
 * out (it holds the scripts for both). A separate page from the app's own, so a website never gets the
 * access the app has.
 */
class YoutubePage {
    final WebView view;

    @SuppressLint("SetJavaScriptEnabled")
    YoutubePage(Activity activity, String url, Runnable onClose) {
        String script = asset(activity, "youtube.js");
        boolean youtube = isYoutube(url);
        String[] adHosts = youtube ? new String[0] : asset(activity, "adhosts.txt").trim().split("\\s+");
        view = new WebView(activity);
        view.setBackgroundColor(Color.BLACK);

        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setAllowFileAccess(false);
        // YouTube shows its TV site only to browsers that say they are on a TV.
        if (youtube) settings.setUserAgentString(
                settings.getUserAgentString().replaceFirst("\\([^)]*\\)", "(Linux; Android 12; SMART-TV)").replace("Version/4.0 ", ""));
        CookieManager.getInstance().setAcceptThirdPartyCookies(view, true);

        view.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void close() {
                activity.runOnUiThread(onClose);
            }

            /** The page before this one, or JPtv when this is the first. */
            @JavascriptInterface
            public void back() {
                activity.runOnUiThread(() -> {
                    if (view.canGoBack()) view.goBack();
                    else onClose.run();
                });
            }
        }, "JptvShell");

        boolean early = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT);
        if (early) {
            WebViewCompat.addDocumentStartJavaScript(view, script,
                    youtube ? new HashSet<>(Arrays.asList("https://youtube.com", "https://*.youtube.com")) : Collections.singleton("*"));
        }
        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView page, WebResourceRequest request) {
                String scheme = request.getUrl().getScheme();
                return isAd(request) || !"https".equals(scheme) && (youtube || !"http".equals(scheme));
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView page, WebResourceRequest request) {
                if (request.isForMainFrame() || !isAd(request)) return null;
                return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            }

            private boolean isAd(WebResourceRequest request) {
                String host = request.getUrl().getHost();
                if (host == null) return false;
                for (String ad : adHosts) {
                    if (host.equals(ad) || host.endsWith("." + ad)) return true;
                }
                return false;
            }

            @Override
            public void onPageStarted(WebView page, String address, Bitmap icon) {
                // For TVs too old for the line above. The script itself runs only once a page.
                if (!early) page.evaluateJavascript(script, null);
            }
        });
        view.setWebChromeClient(new WebChromeClient() {
            @Override
            public Bitmap getDefaultVideoPoster() {
                return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
            }
        });
        view.loadUrl(url);
    }

    void close() {
        CookieManager.getInstance().flush();
        view.destroy();
    }

    /** The site knows a keyboard's Escape and Enter, not a remote's Back and OK. */
    static KeyEvent translate(KeyEvent event) {
        int code;
        switch (event.getKeyCode()) {
            case KeyEvent.KEYCODE_BACK: code = KeyEvent.KEYCODE_ESCAPE; break;
            case KeyEvent.KEYCODE_DPAD_CENTER: code = KeyEvent.KEYCODE_ENTER; break;
            default: return event;
        }
        return new KeyEvent(event.getDownTime(), event.getEventTime(), event.getAction(), code, event.getRepeatCount());
    }

    /** Presses a button, given by the code the web app uses for it. */
    void press(int webKeyCode) {
        int code;
        switch (webKeyCode) {
            case 37: code = KeyEvent.KEYCODE_DPAD_LEFT; break;
            case 38: code = KeyEvent.KEYCODE_DPAD_UP; break;
            case 39: code = KeyEvent.KEYCODE_DPAD_RIGHT; break;
            case 40: code = KeyEvent.KEYCODE_DPAD_DOWN; break;
            case 13: code = KeyEvent.KEYCODE_ENTER; break;
            case 461: code = KeyEvent.KEYCODE_ESCAPE; break;
            case 179: code = KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE; break;
            default: return;
        }
        view.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, code));
        view.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, code));
    }

    private static boolean isYoutube(String url) {
        String host = Uri.parse(url).getHost();
        return host != null && (host.equals("youtube.com") || host.endsWith(".youtube.com"));
    }

    private static String asset(Activity activity, String name) {
        try (InputStream in = activity.getAssets().open("www/" + name)) {
            ByteArrayOutputStream text = new ByteArrayOutputStream();
            byte[] part = new byte[8192];
            for (int n = in.read(part); n > 0; n = in.read(part)) text.write(part, 0, n);
            return text.toString("UTF-8");
        } catch (IOException missing) {
            throw new IllegalStateException(name + " is missing from the app", missing);
        }
    }
}

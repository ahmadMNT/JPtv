/** Websites inside the app: YouTube, one of its videos as a trailer, and the tabs the viewer added. */
package com.zoooz.mobile.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.zoooz.mobile.data.CustomTab
import com.zoooz.mobile.res.Res
import com.zoooz.mobile.text.Word

private const val YOUTUBE_HOME = "https://m.youtube.com/"

/** Schemes a page may open here. Others, such as YouTube's "open in app" links, are ignored. */
fun opensInPage(url: String) = url.startsWith("https://") || url.startsWith("http://") || url.startsWith("about:") || url.startsWith("blob:")

/**
 * A website. [script] runs in it before the page does and takes the ads out; nothing is loaded from [adHosts].
 * Leaving the screen stops whatever was playing. [onLeave] is for Back when there is no earlier page.
 */
@Composable
expect fun WebPage(url: String, script: String, adHosts: List<String>, modifier: Modifier, history: WebHistory, onLeave: () -> Unit)

/** The pages opened inside a website. */
class WebHistory {
    /** There is a page before this one. */
    var canGoBack by mutableStateOf(false)
    var goBack: () -> Unit = {}
}

/** A website as a tab. Once a page inside it is open, a bar on top leads back: iPhones have no Back button. */
@Composable
private fun WebTab(name: String, page: @Composable (Modifier, WebHistory) -> Unit) {
    val history = remember { WebHistory() }
    Column(Modifier.fillMaxSize()) {
        if (history.canGoBack) WebBar(name) { history.goBack() }
        page(Modifier.weight(1f).fillMaxWidth(), history)
    }
}

@Composable
private fun WebBar(title: String, onBack: () -> Unit) {
    Row(Modifier.padding(horizontal = 14.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        BackButton(onBack)
        Text(title, Modifier.padding(start = 12.dp), fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

private suspend fun file(name: String) = Res.readBytes("files/$name").decodeToString()

@Composable
private fun YoutubePage(url: String, modifier: Modifier, history: WebHistory, onLeave: () -> Unit) {
    val script by produceState<String?>(null) { value = file("youtube.js") }
    // Never without the script: the first page would come with its ads.
    script?.let { WebPage(url, it, emptyList(), modifier, history, onLeave) }
}

@Composable
fun YoutubeScreen(app: AppState) = WebTab(t(Word.YOUTUBE)) { modifier, history ->
    YoutubePage(YOUTUBE_HOME, modifier, history) { app.tab = Tab.HOME }
}

/** A tab the viewer added. */
@Composable
fun CustomTabScreen(app: AppState, tab: CustomTab) = key(tab.url) {
    val blocker by produceState<Pair<String, List<String>>?>(null) {
        val hosts = file("adhosts.txt").trim().lines()
        value = file("webtab.js").replace("/* AD_HOSTS */", hosts.joinToString(",") { "'$it'" }) to hosts
    }
    blocker?.let { (script, hosts) ->
        WebTab(tab.name) { modifier, history -> WebPage(tab.url, script, hosts, modifier, history) { app.tab = Tab.HOME } }
    }
}

/** A title's trailer, on YouTube. */
@Composable
fun TrailerScreen(app: AppState, trailer: Screen.Trailer) {
    Column(Modifier.fillMaxSize()) {
        // Always there, and straight back to the title.
        WebBar(trailer.title) { app.pop() }
        YoutubePage("https://m.youtube.com/watch?v=${trailer.video}", Modifier.weight(1f), remember { WebHistory() }) { app.pop() }
    }
}

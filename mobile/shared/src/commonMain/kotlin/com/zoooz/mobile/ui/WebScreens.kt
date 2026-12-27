/** Websites inside the app: YouTube, one of its videos as a trailer, and the tabs the viewer added. */
package com.zoooz.mobile.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.zoooz.mobile.data.CustomTab
import com.zoooz.mobile.res.Res

private const val YOUTUBE_HOME = "https://m.youtube.com/"

/** Schemes a page may open here. Others, such as YouTube's "open in app" links, are ignored. */
fun opensInPage(url: String) = url.startsWith("https://") || url.startsWith("http://") || url.startsWith("about:") || url.startsWith("blob:")

fun isAdHost(host: String?, adHosts: List<String>) = host != null && adHosts.any { host == it || host.endsWith(".$it") }

/**
 * A website. [script] runs in it before the page does and takes the ads out; nothing is loaded from [adHosts].
 * Leaving the screen stops whatever was playing. [onLeave] is for Back when there is no earlier page.
 */
@Composable
expect fun WebPage(url: String, script: String, adHosts: List<String>, modifier: Modifier, onLeave: () -> Unit)

private suspend fun file(name: String) = Res.readBytes("files/$name").decodeToString()

@Composable
private fun YoutubePage(url: String, modifier: Modifier, onLeave: () -> Unit) {
    val script by produceState<String?>(null) { value = file("youtube.js") }
    // Never without the script: the first page would come with its ads.
    script?.let { WebPage(url, it, emptyList(), modifier, onLeave) }
}

@Composable
fun YoutubeScreen(app: AppState) = YoutubePage(YOUTUBE_HOME, Modifier.fillMaxSize()) { app.tab = Tab.HOME }

/** A tab the viewer added. */
@Composable
fun CustomTabScreen(app: AppState, tab: CustomTab) = key(tab.url) {
    val blocker by produceState<Pair<String, List<String>>?>(null) {
        val hosts = file("adhosts.txt").trim().lines()
        value = file("webtab.js").replace("/* AD_HOSTS */", hosts.joinToString(",") { "'$it'" }) to hosts
    }
    blocker?.let { (script, hosts) -> WebPage(tab.url, script, hosts, Modifier.fillMaxSize()) { app.tab = Tab.HOME } }
}

/** A title's trailer, on YouTube. */
@Composable
fun TrailerScreen(app: AppState, trailer: Screen.Trailer) {
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            BackButton({ app.pop() })
            Text(trailer.title, Modifier.padding(start = 12.dp), fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        YoutubePage("https://m.youtube.com/watch?v=${trailer.video}", Modifier.weight(1f)) { app.pop() }
    }
}

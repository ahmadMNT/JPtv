/** A movie's or series' own page. */
package com.zoooz.mobile.ui

import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items as gridItems
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zoooz.mobile.data.Episode
import com.zoooz.mobile.data.Item
import com.zoooz.mobile.data.Kind
import com.zoooz.mobile.data.SourceData
import com.zoooz.mobile.data.isFavorite
import com.zoooz.mobile.data.resumePosition
import com.zoooz.mobile.data.seriesResume
import com.zoooz.mobile.data.toggleFavorite
import com.zoooz.mobile.player.formatTime
import com.zoooz.mobile.text.Word
import com.zoooz.mobile.text.episodeTitle

@Composable
fun DetailsScreen(app: AppState, item: Item) {
    val colors = LocalPalette.current
    val loader = rememberLoad(item.key, app.generation) { app.library().details(item) }
    val details = (loader.state as? Load.Done)?.value
    val episodes = details?.episodes.orEmpty()
    val saved = app.saved
    val series = item.kind == Kind.SERIES
    val resume = if (series) saved.seriesResume(item.id, episodes) else null
    var chosenSeason by rememberSaveable { mutableStateOf(-1) }
    val seasons = episodes.map { it.season }.distinct()
    val season = chosenSeason.takeIf { it in seasons } ?: resume?.episode?.season ?: seasons.firstOrNull()

    val wide = LocalWide.current
    val look = LocalTheme.current.look
    val seasonChips: LazyListScope.() -> Unit = {
        items(seasons) { n -> Chip(t(Word.SEASON, "n" to n), n == season, { chosenSeason = n }, scale = LocalTitleScale.current) }
    }
    val infoBlock: @Composable () -> Unit = {
        Column(Modifier.padding(horizontal = 18.dp)) {
            Heading(item.name)
            Text(metaLine(item, details), Modifier.padding(top = 4.dp, bottom = 14.dp), color = colors.muted, fontSize = 13.sp)
            val target = resume?.episode ?: episodes.firstOrNull()
            val at = saved.resumePosition(item.id)
            val playText = when {
                series && target == null -> t(Word.LOADING)
                series -> t(if (resume != null) Word.RESUME_EPISODE else Word.PLAY_EPISODE, "season" to target!!.season, "episode" to target.number)
                at > 0 -> "${t(Word.RESUME)} · ${formatTime(at)}"
                else -> t(Word.WATCH_NOW)
            }
            val play = { if (!series) app.play(item) else if (target != null) app.play(item, target, episodes) }
            val ready = !series || target != null
            val favorite = saved.isFavorite(item)
            val heart = if (favorite) Icons.heartFull else Icons.heart
            val favoriteText = t(if (favorite) Word.REMOVE_FAVORITE else Word.ADD_FAVORITE)
            val toggle = { app.store.updateSaved { toggleFavorite(item) } }
            val trailer: @Composable (Modifier) -> Unit = { modifier ->
                details?.trailer?.let { video ->
                    QuietButton(t(Word.TRAILER), Icons.trailer, { app.push(Screen.Trailer(item.name, video)) }, modifier, split = look == Look.CARDS)
                }
            }
            if (look == Look.CARDS) {
                // On top of each other, each with its picture at the far end.
                Column(Modifier.widthIn(max = 420.dp).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    QuietButton(playText, Icons.play, play, Modifier.fillMaxWidth(), split = true, main = true, enabled = ready)
                    trailer(Modifier.fillMaxWidth())
                    QuietButton(favoriteText, heart, toggle, Modifier.fillMaxWidth(), split = true)
                }
            } else {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    GoldButton(playText, play, Modifier.weight(1f), Icons.play, enabled = ready)
                    if (wide) trailer(Modifier.padding(start = 10.dp))
                    Spacer(Modifier.width(10.dp))
                    RoundButton(heart, favoriteText, toggle, size = 48.dp, tint = if (favorite) colors.accent else null)
                }
                // A phone is too narrow for both words side by side.
                if (!wide) trailer(Modifier.padding(top = 10.dp).fillMaxWidth())
            }
            val plot = details?.plot ?: item.plot
            if (plot != null) Text(plot, Modifier.padding(top = 14.dp), color = colors.muted, fontSize = 14.sp, lineHeight = 20.sp)
            if (look == Look.CARDS && !series) {
                listOf(Word.CAST to details?.cast, Word.DIRECTOR to details?.director, Word.COUNTRY to details?.country).forEach { (word, value) ->
                    if (value != null) {
                        Text(t(word), Modifier.padding(top = 14.dp), fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Text(value, color = colors.muted, fontSize = 13.sp, lineHeight = 18.sp)
                    }
                }
            }
        }
    }
    val rest: LazyListScope.() -> Unit = {
        when {
            loader.state is Load.Busy && series -> item {
                Box(Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
            }
            loader.state is Load.Failed && series -> item {
                Column(Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(errorText((loader.state as Load.Failed).error), Modifier.padding(bottom = 12.dp), color = colors.muted)
                    GoldButton(t(Word.TRY_AGAIN), loader.retry)
                }
            }
            series && episodes.isEmpty() -> item { Message(t(Word.NO_EPISODES)) }
            series -> {
                item {
                    if (look == Look.SHEET) EpisodesHeading(Modifier.padding(horizontal = 18.dp))
                    // With a single season there is nothing to choose.
                    if (seasons.size < 2) Spacer(Modifier.height(14.dp))
                    else LazyRow(
                        Modifier.padding(top = 18.dp, bottom = 12.dp),
                        contentPadding = PaddingValues(horizontal = 18.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        seasonChips()
                    }
                }
                items(episodes.filter { it.season == season }, key = { it.id }) { episode ->
                    EpisodeRow(episode, saved, current = false) { app.play(item, episode, episodes) }
                }
            }
        }
    }
    if (wide && look != null && series && episodes.isNotEmpty()) {
        // The picture behind the details, and the episodes across the whole width below.
        Column(Modifier.fillMaxSize()) {
            Box(Modifier.fillMaxWidth()) {
                val direction = LocalLayoutDirection.current
                Picture(details?.backdrop ?: item.backdrop ?: details?.image ?: item.image, item.name, Modifier.matchParentSize(), initials = false)
                val fade = listOf(colors.bg, colors.bg.copy(alpha = .8f), Color.Transparent)
                Box(Modifier.matchParentSize().background(Brush.horizontalGradient(if (direction == LayoutDirection.Rtl) fade.reversed() else fade)))
                Box(Modifier.matchParentSize().background(Brush.verticalGradient(.6f to Color.Transparent, 1f to colors.bg)))
                Row(Modifier.padding(start = 18.dp, top = 18.dp, bottom = 14.dp)) {
                    BackButton({ app.pop() })
                    Box(Modifier.fillMaxWidth(.62f)) { infoBlock() }
                }
            }
            val grid: @Composable (Modifier) -> Unit = { modifier ->
                LazyVerticalGrid(
                    GridCells.Adaptive(190.dp),
                    modifier,
                    contentPadding = PaddingValues(horizontal = 18.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    gridItems(episodes.filter { it.season == season }, key = { it.id }) { episode ->
                        EpisodeCard(episode, item.image, saved, current = false) { app.play(item, episode, episodes) }
                    }
                }
            }
            if (look == Look.SHEET) {
                EpisodesHeading(Modifier.padding(horizontal = 18.dp))
                Row(Modifier.weight(1f)) {
                    if (seasons.size > 1) {
                        LazyColumn(contentPadding = PaddingValues(start = 18.dp, end = 14.dp, top = 12.dp, bottom = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { seasonChips() }
                        Box(Modifier.padding(vertical = 12.dp).width(1.dp).fillMaxHeight().background(colors.line))
                    }
                    grid(Modifier.weight(1f))
                }
            } else {
                Box(Modifier.fillMaxWidth().height(1.dp).background(colors.line))
                if (seasons.size > 1) LazyRow(contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) { seasonChips() }
                grid(Modifier.weight(1f))
            }
        }
    } else if (wide) {
        // Poster beside the details, and the episodes down the right.
        Row(Modifier.fillMaxSize()) {
            Box(Modifier.width(330.dp).fillMaxHeight().padding(start = 24.dp, top = 24.dp, end = 8.dp)) {
                Picture(details?.image ?: item.image, item.name, Modifier.fillMaxWidth().aspectRatio(2f / 3f).clip(corners(22.dp)))
                BackButton({ app.pop() }, Modifier.padding(10.dp))
            }
            LazyColumn(Modifier.weight(1f).fillMaxHeight(), contentPadding = PaddingValues(top = 24.dp, bottom = 24.dp)) {
                item { infoBlock() }
                rest()
            }
        }
    } else {
        Box(Modifier.fillMaxSize()) {
            LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 24.dp)) {
                item {
                    Box(Modifier.fillMaxWidth().height(280.dp)) {
                        Picture(details?.backdrop ?: item.backdrop ?: details?.image ?: item.image, item.name, Modifier.fillMaxSize(), initials = false)
                        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(.5f to Color.Transparent, 1f to colors.bg)))
                    }
                }
                item { infoBlock() }
                rest()
            }
            // Over the list, so it is still there after scrolling down to the episodes.
            BackButton({ app.pop() }, Modifier.padding(14.dp))
        }
    }
}

/** "Episodes", underlined, on a line across the page. */
@Composable
private fun EpisodesHeading(modifier: Modifier) {
    val colors = LocalPalette.current
    Box(modifier.padding(top = 16.dp).fillMaxWidth()) {
        Box(Modifier.align(Alignment.BottomStart).fillMaxWidth().height(1.dp).background(colors.text.copy(alpha = .34f)))
        Text(
            t(Word.EPISODES),
            Modifier.drawBehind { drawRect(colors.text, Offset(0f, size.height - 3.dp.toPx()), Size(size.width, 3.dp.toPx())) }.padding(bottom = 9.dp),
            fontWeight = FontWeight.Bold, fontSize = 17.sp,
        )
    }
}

/** An episode as a picture with its name below. */
@Composable
fun EpisodeCard(episode: Episode, fallbackImage: String?, saved: SourceData, current: Boolean, modifier: Modifier = Modifier, onClick: () -> Unit) {
    val colors = LocalPalette.current
    val scale = LocalTitleScale.current
    val cards = LocalTheme.current.look == Look.CARDS
    Column(modifier.clickable(onClick = onClick)) {
        Box(
            Modifier.fillMaxWidth().aspectRatio(16f / 9f).clip(corners(9.dp))
                .then(if (current) Modifier.border(3.dp, if (cards) colors.accent else colors.text, corners(9.dp)) else Modifier),
        ) {
            Picture(episode.image ?: fallbackImage, episode.number.toString(), Modifier.fillMaxSize().padding(if (current) 3.dp else 0.dp))
            if (!cards) PlayMark()
            WatchedBar(saved, episode.id)
        }
        val title = episodeTitle(episode.title, LocalLanguage.current)
        if (cards) Text(t(Word.EPISODE_NUMBER, "n" to episode.number), Modifier.padding(top = 6.dp), color = colors.muted, fontSize = 12.sp * scale)
        Text(
            if (cards) title else "${episode.number}. $title",
            Modifier.padding(top = if (cards) 0.dp else 6.dp),
            color = colors.text, fontSize = 13.5.sp * scale, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun EpisodeRow(episode: Episode, saved: SourceData, current: Boolean, fallbackImage: String? = null, onClick: () -> Unit) {
    val colors = LocalPalette.current
    val look = LocalTheme.current.look
    Row(
        Modifier.fillMaxWidth()
            .then(
                // Each on its own panel, with a ring around the one that is playing.
                if (look != Look.CARDS) Modifier
                else Modifier.padding(horizontal = 14.dp, vertical = 4.dp).clip(corners(12.dp)).background(if (current) colors.panelHigh else colors.panel)
                    .then(if (current) Modifier.border(2.dp, colors.accent, corners(12.dp)) else Modifier),
            )
            .clickable(onClick = onClick).padding(horizontal = if (look == Look.CARDS) 8.dp else 18.dp, vertical = if (look == Look.CARDS) 8.dp else 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(112.dp, 66.dp).clip(corners(10.dp))) {
            Picture(episode.image ?: fallbackImage, episode.number.toString(), Modifier.fillMaxSize())
            if (look == Look.SHEET) PlayMark()
            WatchedBar(saved, episode.id)
        }
        if (look == Look.CARDS) {
            Column(Modifier.weight(1f).padding(start = 12.dp)) {
                Text(t(Word.EPISODE_NUMBER, "n" to episode.number), color = colors.muted, fontSize = 12.sp)
                Text(episode.title, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
        } else Text(
            "${episode.number} · ${episode.title}",
            Modifier.weight(1f).padding(start = 12.dp),
            color = if (current) colors.accent else colors.text,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

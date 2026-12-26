/** The controls of movies and series in the themes that arrange them in their own way. */
package com.zoooz.mobile.player

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zoooz.mobile.data.Episode
import com.zoooz.mobile.data.Item
import com.zoooz.mobile.data.SourceData
import com.zoooz.mobile.text.Language
import com.zoooz.mobile.text.Word
import com.zoooz.mobile.text.episodeTitle
import com.zoooz.mobile.ui.BackButton
import com.zoooz.mobile.ui.Chip
import com.zoooz.mobile.ui.EpisodeCard
import com.zoooz.mobile.ui.EpisodeRow
import com.zoooz.mobile.ui.Icons
import com.zoooz.mobile.ui.LocalLanguage
import com.zoooz.mobile.ui.LocalPalette
import com.zoooz.mobile.ui.LocalTitleScale
import com.zoooz.mobile.ui.RoundButton
import com.zoooz.mobile.ui.t

/** What the controls show and do. A button without an action can't be used here. */
internal class PlayerControls(
    val item: Item,
    val episode: Episode?,
    val episodes: List<Episode>,
    val state: PlayerState,
    val position: Double,
    val choosing: Choosing?,
    val browsing: Boolean,
    val saved: SourceData,
    val onBack: () -> Unit,
    val onEpisodes: () -> Unit,
    val onRestart: () -> Unit,
    val onPrevious: (() -> Unit)?,
    val onTogglePlay: () -> Unit,
    val onNext: (() -> Unit)?,
    val onChoose: (Choosing) -> Unit,
    val onSelect: (Choosing, String?) -> Unit,
    val onEpisode: (Episode) -> Unit,
    val onPictureInPicture: (() -> Unit)?,
    val seekBar: @Composable (Modifier) -> Unit,
) {
    /** The menus that have something to choose from. */
    val menus = listOfNotNull(Choosing.SUBTITLES.takeIf { state.subtitles.isNotEmpty() }, Choosing.AUDIO.takeIf { state.audio.size > 1 })
    fun tracks(which: Choosing) = if (which == Choosing.AUDIO) state.audio else state.subtitles
}

private val BAR = Color(0xFF050505)

@Composable
private fun name(which: Choosing) = t(if (which == Choosing.AUDIO) Word.AUDIO else Word.SUBTITLES)

/** The picture alone. One that is [open] takes the theme's color, or in [filled] sits on it. */
@Composable
private fun Plain(icon: ImageVector, label: String, onClick: (() -> Unit)?, open: Boolean = false, filled: Boolean = false, size: Dp = 44.dp, tint: Color = Color.White) {
    RoundButton(
        icon, label, { onClick?.invoke() },
        size = size, enabled = onClick != null, plain = true, highlighted = open && filled,
        tint = if (open) (if (filled) LocalPalette.current.ink else LocalPalette.current.accent) else tint,
    )
}

@Composable
private fun PlayingButtons(controls: PlayerControls, tint: Color) {
    val playing = controls.state.playing
    Plain(Icons.restart, t(Word.RESTART), controls.onRestart)
    Plain(Icons.previous, t(Word.PREVIOUS), controls.onPrevious)
    Plain(if (playing) Icons.pause else Icons.play, t(if (playing) Word.PAUSE else Word.PLAY), controls.onTogglePlay, size = 56.dp, tint = tint)
    Plain(Icons.next, t(Word.NEXT), controls.onNext)
}

@Composable
private fun MenuButtons(controls: PlayerControls, filled: Boolean) {
    listOf(Choosing.AUDIO, Choosing.SUBTITLES).forEach { which ->
        Plain(
            if (which == Choosing.AUDIO) Icons.audio else Icons.subtitles, name(which),
            if (which in controls.menus) ({ controls.onChoose(which) }) else null,
            open = controls.choosing == which, filled = filled,
        )
    }
    Plain(Icons.episodes, t(Word.EPISODES), if (controls.episodes.isEmpty()) null else controls.onEpisodes, open = controls.browsing, filled = filled)
}

/** Touches that land on a menu stay there: the video behind it would close it. */
@Composable
private fun Modifier.keepsTouches() = clickable(remember { MutableInteractionSource() }, indication = null) {}

/* ---------- a strip above the progress bar, everything else on one line below it ---------- */

@Composable
internal fun BoxScope.SheetControls(controls: PlayerControls) {
    Box(
        Modifier.fillMaxSize().background(
            Brush.verticalGradient(0f to Color.Black.copy(alpha = .7f), .28f to Color.Transparent, .55f to Color.Transparent, 1f to Color.Black.copy(alpha = .95f)),
        ),
    )
    Column(Modifier.fillMaxSize().safeDrawingPadding().padding(vertical = 8.dp)) {
        Row(Modifier.padding(horizontal = 24.dp), verticalAlignment = Alignment.CenterVertically) {
            BackButton(controls.onBack)
            Column(Modifier.weight(1f).padding(horizontal = 14.dp), horizontalAlignment = Alignment.End) {
                Text(controls.item.name, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 17.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                controls.episode?.let {
                    val language = LocalLanguage.current
                    val number = if (language == Language.AR) t(Word.EPISODE_LINE, "season" to it.season, "episode" to it.number) else "S${it.season} : E${it.number}"
                    Text("$number “${episodeTitle(it.title, language)}”", color = Color.White.copy(alpha = .85f), fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.End)
                }
            }
            controls.onPictureInPicture?.let { RoundButton(Icons.pictureInPicture, t(Word.PICTURE_IN_PICTURE), it) }
        }
        Spacer(Modifier.weight(1f))
        if (controls.browsing) EpisodeStrip(controls)
        controls.choosing?.let { TrackStrip(controls, it) }
        if (controls.state.duration > 0) controls.seekBar(Modifier.fillMaxWidth().padding(horizontal = 24.dp))
        Row(Modifier.fillMaxWidth().padding(horizontal = 24.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("${formatTime(controls.position)} / ${formatTime(controls.state.duration)}", Modifier.weight(1f), color = Color.White, fontSize = 15.sp, maxLines = 1)
            PlayingButtons(controls, Color.White)
            Row(Modifier.weight(1f), horizontalArrangement = Arrangement.End) { MenuButtons(controls, filled = false) }
        }
    }
}

private fun Modifier.strip() = fillMaxWidth().background(Color(0xEB0C0A09)).border(1.dp, Color.White.copy(alpha = .12f))

@Composable
private fun EpisodeStrip(controls: PlayerControls) {
    val episodes = controls.episodes
    val seasons = remember(episodes) { episodes.map { it.season }.distinct() }
    var season by remember { mutableStateOf(controls.episode?.season ?: seasons.first()) }
    Column(Modifier.strip().keepsTouches().padding(vertical = 8.dp)) {
        if (seasons.size > 1) LazyRow(
            state = rememberLazyListState(seasons.indexOf(season).coerceAtLeast(0)),
            contentPadding = PaddingValues(horizontal = 24.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(seasons) { n -> Chip(t(Word.SEASON, "n" to n), n == season, { season = n }, scale = LocalTitleScale.current * .9f) }
        }
        val shown = episodes.filter { it.season == season }
        // Opens at the episode that is playing, and another season at its start.
        val list = remember(season) { LazyListState(shown.indexOfFirst { it.id == controls.episode?.id }.coerceAtLeast(0)) }
        LazyRow(Modifier.padding(top = 8.dp), list, PaddingValues(horizontal = 24.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            items(shown, key = { it.id }) { episode ->
                EpisodeCard(episode, controls.item.image, controls.saved, current = episode.id == controls.episode?.id, modifier = Modifier.width(142.dp)) { controls.onEpisode(episode) }
            }
        }
    }
}

@Composable
private fun TrackStrip(controls: PlayerControls, open: Choosing) {
    val colors = LocalPalette.current
    val offered = choices(controls, open)
    Column(Modifier.strip().keepsTouches().padding(vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.width(360.dp).border(1.dp, Color.White.copy(alpha = .28f))) {
            controls.menus.forEach { which ->
                Text(
                    name(which),
                    Modifier.weight(1f).then(if (which == open) Modifier.background(Color.White) else Modifier)
                        .clickable { if (which != open) controls.onChoose(which) }.padding(vertical = 9.dp),
                    color = if (which == open) BAR else Color.White.copy(alpha = .75f),
                    fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, fontSize = 14.sp,
                )
            }
        }
        LazyRow(Modifier.padding(top = 10.dp), contentPadding = PaddingValues(horizontal = 24.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            items(offered) { choice ->
                Text(
                    choice.label,
                    Modifier.clickable { controls.onSelect(open, choice.id) }.padding(horizontal = 14.dp, vertical = 10.dp),
                    color = if (choice.selected) colors.accent else Color.White,
                    fontWeight = if (choice.selected) FontWeight.Bold else FontWeight.Normal, fontSize = 15.sp,
                )
            }
        }
    }
}

private class TrackChoice(val label: String, val id: String?, val selected: Boolean)

@Composable
private fun choices(controls: PlayerControls, which: Choosing): List<TrackChoice> {
    val tracks = controls.tracks(which)
    val off = if (which == Choosing.SUBTITLES) listOf(TrackChoice(t(Word.OFF), null, tracks.none { it.selected })) else emptyList()
    return off + tracks.mapIndexed { i, track -> TrackChoice(track.label.ifEmpty { t(Word.TRACK, "n" to i + 1) }, track.id, track.selected) }
}

/* ---------- solid bars at the top and bottom, and cards under the icons at the top ---------- */

@Composable
internal fun BoxScope.CardControls(controls: PlayerControls) {
    Box(Modifier.align(Alignment.TopCenter).fillMaxWidth().background(BAR).keepsTouches()) {
        Row(Modifier.windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Top)).height(56.dp).padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            Plain(Icons.back, t(Word.BACK), controls.onBack)
            Column(Modifier.weight(1f).padding(horizontal = 10.dp)) {
                Text(t(Word.WATCHING), color = Color.White.copy(alpha = .7f), fontSize = 11.sp, lineHeight = 14.sp)
                val episode = controls.episode?.let { " · " + t(Word.EPISODE_LINE, "season" to it.season, "episode" to it.number) }.orEmpty()
                Text(controls.item.name + episode, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            MenuButtons(controls, filled = true)
            controls.onPictureInPicture?.let { Plain(Icons.pictureInPicture, t(Word.PICTURE_IN_PICTURE), it) }
        }
    }
    Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().background(BAR).keepsTouches()) {
        Row(Modifier.windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom)).height(60.dp).padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            PlayingButtons(controls, LocalPalette.current.accent)
            if (controls.state.duration > 0) {
                Text(formatTime(controls.position), Modifier.padding(start = 12.dp), color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                controls.seekBar(Modifier.weight(1f).padding(horizontal = 14.dp))
                Text(formatTime(controls.state.duration), color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            }
        }
    }
    val card = Modifier.align(Alignment.TopEnd).safeDrawingPadding().padding(top = 64.dp, bottom = 68.dp, end = 16.dp)
        .clip(RoundedCornerShape(20.dp)).background(LocalPalette.current.panel).keepsTouches()
    if (controls.browsing) EpisodeListCard(controls, card.width(370.dp).fillMaxHeight())
    if (controls.choosing != null) TrackCard(controls, card)
}

@Composable
private fun EpisodeListCard(controls: PlayerControls, modifier: Modifier) {
    val episodes = controls.episodes
    val seasons = remember(episodes) { episodes.map { it.season }.distinct() }
    var season by remember { mutableStateOf(controls.episode?.season ?: seasons.first()) }
    val shown = episodes.filter { it.season == season }
    Column(modifier) {
        if (seasons.size > 1) LazyRow(
            state = rememberLazyListState(seasons.indexOf(season).coerceAtLeast(0)),
            contentPadding = PaddingValues(start = 14.dp, end = 14.dp, top = 12.dp, bottom = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(seasons) { n -> Chip(t(Word.SEASON, "n" to n), n == season, { season = n }, scale = LocalTitleScale.current * .9f) }
        }
        val list = remember(season) { LazyListState(shown.indexOfFirst { it.id == controls.episode?.id }.coerceAtLeast(0)) }
        LazyColumn(state = list, contentPadding = PaddingValues(top = if (seasons.size > 1) 0.dp else 10.dp, bottom = 10.dp)) {
            items(shown, key = { it.id }) { episode ->
                val named = episode.copy(title = episodeTitle(episode.title, LocalLanguage.current))
                EpisodeRow(named, controls.saved, current = episode.id == controls.episode?.id, fallbackImage = controls.item.image) { controls.onEpisode(episode) }
            }
        }
    }
}

/** Subtitles and audio side by side. */
@Composable
private fun TrackCard(controls: PlayerControls, modifier: Modifier) {
    val colors = LocalPalette.current
    Row(modifier.padding(horizontal = 6.dp, vertical = 12.dp)) {
        controls.menus.forEach { which ->
            Column(Modifier.width(190.dp).heightIn(max = 420.dp).verticalScroll(rememberScrollState()).padding(horizontal = 6.dp)) {
                Text(name(which), Modifier.padding(horizontal = 12.dp, vertical = 6.dp), fontWeight = FontWeight.Bold, fontSize = 15.sp)
                choices(controls, which).forEach { choice ->
                    val color = if (choice.selected) colors.ink else colors.text
                    Row(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(9.dp)).then(if (choice.selected) Modifier.background(colors.highlight) else Modifier)
                            .clickable { controls.onSelect(which, choice.id) }.padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(choice.label, Modifier.weight(1f), color = color, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        if (choice.selected) Icon(Icons.check, null, Modifier.size(17.dp), tint = color)
                    }
                }
            }
        }
    }
}

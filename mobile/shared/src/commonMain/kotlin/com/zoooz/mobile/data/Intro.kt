/**
 * Where the opening of a movie or episode is. The file doesn't say, so this asks TheIntroDB (theintrodb.org),
 * a free database that viewers fill in. It needs to know exactly which title it is. Many providers send the title's
 * TMDB number for that; for a series without one, TVmaze (tvmaze.com) is asked for its number by name and year.
 * The TV app does the same, in src/player/intro.ts.
 */
package com.zoooz.mobile.data

import io.ktor.http.encodeURLParameter
import kotlin.math.abs
import kotlinx.coroutines.CancellationException
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull

/** In seconds. */
data class Intro(val start: Double, val end: Double)

/** [id] is the number at themoviedb.org, as `tmdb_id=…`, or for a series at thetvdb.com, as `tvdb_id=…`. */
fun introUrl(id: String, episode: Episode?, duration: Double): String {
    val which = if (episode == null) "" else "&season=${episode.season}&episode=${episode.number}"
    return "https://api.theintrodb.org/v4/media?$id$which&duration_ms=${(duration * 1000).toLong()}"
}

/** The first usable opening in an answer. One without a start begins with the video. */
fun readIntro(answer: JsonElement, duration: Double): Intro? {
    val parts = (answer as? JsonObject)?.get("intro") as? JsonArray ?: return null
    fun JsonObject.seconds(name: String) = (get(name) as? JsonPrimitive)?.content?.toDoubleOrNull()?.div(1000)
    return parts.filterIsInstance<JsonObject>()
        .mapNotNull { part -> part.seconds("end_ms")?.let { Intro(part.seconds("start_ms") ?: 0.0, it) } }
        .firstOrNull { it.start >= 0 && it.end - it.start >= 5 && it.end < duration }
}

private val tags = listOf(
    Regex("""\[[^\]]*\]|\([^)]*\)|\|[^|]{1,12}\|"""),
    Regex("""\b(4K|8K|UHD|FHD|HDR|HD|SD|HEVC|H265|1080p|720p|MULTI|DUAL|DUBBED|SUBBED)\b""", RegexOption.IGNORE_CASE),
)
private val prefix = Regex("""^[A-Z0-9+]{2,6}\s*[-:|]\s*""")
private val yearInName = Regex("""\(((19|20)\d\d)\)""")

/** What to search a provider's title by: without its tags, and then also without a prefix like "EN - ". */
fun searchNames(name: String): List<String> {
    val plain = tags.fold(name) { left, tag -> left.replace(tag, " ") }
        .trim { it.isWhitespace() || it in "-:|" }.replace(Regex("""\s+"""), " ")
    return listOf(plain, plain.replace(prefix, "")).filter { it.isNotEmpty() }.distinct()
}

private const val ACCENTED = "àáâãäåāăąçćčďèéêëēęěğìíîïīıłñńňòóôõöøōőřśşșšţťùúûüūůűýÿźżž"
private const val PLAIN = "aaaaaaaaacccdeeeeeeegiiiiiilnnnoooooooorssssttuuuuuuuyyzzz"

/** Only the letters and digits, so "Kuruluş: Osman" and "Kurulus Osman" are the same. */
private fun letters(name: String) = name.lowercase().replace("&", "and")
    .map { c -> ACCENTED.indexOf(c).let { if (it < 0) c else PLAIN[it] } }
    .filter { it.isLetterOrDigit() }.joinToString("")

/**
 * The number of the show meant by this name, from TVmaze's search results. Nothing when it could be several:
 * another show's intro would make the button appear at the wrong moment.
 */
fun pickShow(results: JsonElement, name: String, year: Int?): String? {
    class Show(val tvdb: String?, val name: String, val year: Int?)
    fun JsonObject.word(key: String) = (get(key) as? JsonPrimitive)?.contentOrNull
    val shows = (results as? JsonArray ?: return null).mapNotNull { (it as? JsonObject)?.get("show") as? JsonObject }.map {
        Show((it["externals"] as? JsonObject)?.word("thetvdb"), letters(it.word("name").orEmpty()), it.word("premiered")?.take(4)?.toIntOrNull())
    }
    val same = shows.filter { it.name == letters(name) }
    // Providers are often a year off, or give the year of the newest season.
    val found = when {
        same.size == 1 && (year == null || (same[0].year ?: 0) <= year + 1) -> same
        year != null && same.isNotEmpty() ->
            listOf(0, 1).map { off -> same.filter { it.year != null && abs(it.year - year) == off } }.firstOrNull { it.isNotEmpty() }.orEmpty()
        // Known by another name in English, like Money Heist.
        year != null -> shows.filter { it.year == year }
        else -> emptyList()
    }
    return found.singleOrNull()?.tvdb
}

private val knownShows = mutableMapOf<String, String?>()

/** A series' number by its name. The year may also be in the name, as in "Friends (1994)". */
private suspend fun findShow(name: String, year: String?): String? {
    val from = yearInName.find(name)?.groupValues?.get(1) ?: year
    val key = "$name $from"
    if (key !in knownShows) {
        var tvdb: String? = null
        for (search in searchNames(name)) {
            val results = Http.json("https://api.tvmaze.com/search/shows?q=${search.encodeURLParameter()}")
            tvdb = pickShow(results, search, from?.toIntOrNull())
            if (tvdb != null) break
        }
        knownShows[key] = tvdb
    }
    return knownShows[key]
}

suspend fun findIntro(name: String, year: String?, tmdb: String?, episode: Episode?, duration: Double): Intro? = try {
    val id = if (tmdb != null) "tmdb_id=$tmdb" else if (episode == null) null else findShow(name, year)?.let { "tvdb_id=$it" }
    id?.let { readIntro(Http.json(introUrl(it, episode, duration)), duration) }
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    // Offline, or the service is gone: there is just no button.
    null
}

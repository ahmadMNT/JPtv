/**
 * Where the opening of a movie or episode is. The file doesn't say, so this asks TheIntroDB (theintrodb.org),
 * a free database that viewers fill in. It only gets the title's TMDB number, the episode and the length,
 * and only knows titles for which the provider sends that number. The TV app does the same, in src/player/intro.ts.
 */
package com.zoooz.mobile.data

import kotlinx.coroutines.CancellationException
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/** In seconds. */
data class Intro(val start: Double, val end: Double)

fun introUrl(tmdb: String, episode: Episode?, duration: Double): String {
    val which = if (episode == null) "" else "&season=${episode.season}&episode=${episode.number}"
    return "https://api.theintrodb.org/v4/media?details=true&tmdb_id=$tmdb$which&duration_ms=${(duration * 1000).toLong()}"
}

/**
 * Moves an opening that was measured on a copy of another length to where it should be in this one.
 * The database answers with the closest copy it has, which can be minutes longer or shorter.
 * ponytail: lengths alone can't tell where a shorter copy was cut, so this assumes the beginning (a recap or a logo),
 * by 30 seconds at most. A wrong guess shows the button too early, never too late. Comparing the sound would settle it.
 */
private fun Intro.fit(measured: Double, duration: Double): Intro {
    if (measured <= 0) return this
    val speed = duration / measured
    // A film at 24 pictures a second that plays at 25, as on European TV: everything comes 4% sooner.
    val rate = if (speed > 0.95 && speed < 0.965) 23.976 / 25 else 1.0
    val early = (measured * rate - duration).coerceIn(0.0, 30.0).coerceAtMost(start * rate)
    return Intro(start * rate - early, end * rate - early)
}

/** The first usable opening in an answer. One without a start begins with the video. */
fun readIntro(answer: JsonElement, duration: Double): Intro? {
    if (answer !is JsonObject) return null
    val parts = answer["intro"] as? JsonArray ?: return null
    fun JsonObject.seconds(name: String) = (get(name) as? JsonPrimitive)?.content?.toDoubleOrNull()?.div(1000)
    val measured = answer.seconds("group_duration_ms") ?: 0.0
    return parts.filterIsInstance<JsonObject>()
        .mapNotNull { part -> part.seconds("end_ms")?.let { Intro(part.seconds("start_ms") ?: 0.0, it).fit(measured, duration) } }
        .firstOrNull { it.start >= 0 && it.end - it.start >= 5 && it.end < duration }
}

suspend fun findIntro(tmdb: String, episode: Episode?, duration: Double): Intro? = try {
    readIntro(Http.json(introUrl(tmdb, episode, duration)), duration)
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    // Offline, or the service is gone: there is just no button.
    null
}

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
import kotlin.math.abs

/** In seconds. */
data class Intro(val start: Double, val end: Double)

fun introUrl(tmdb: String, episode: Episode?, duration: Double): String {
    val which = if (episode == null) "" else "&season=${episode.season}&episode=${episode.number}"
    return "https://api.theintrodb.org/v4/media?details=true&tmdb_id=$tmdb$which&duration_ms=${(duration * 1000).toLong()}"
}

/**
 * Fits times that were measured on a copy of another length to this one; null when the copies differ too much.
 * The database answers with the closest copy it has, which can be minutes longer or shorter, and doesn't say so.
 * ponytail: assumes a shorter copy lost its beginning (a recap or a logo), as the lengths alone can't tell.
 * When it lost its end instead, the button comes that much too early. Comparing the sound would settle it.
 */
private fun fitter(measured: Double?, duration: Double): ((Double) -> Double)? {
    if (measured == null || measured <= 0) return { it }
    val speed = duration / measured
    // A film at 24 pictures a second that plays at 25, as on European TV: everything comes 4% sooner.
    if (speed > 0.957 && speed < 0.962) return { it * speed }
    val missing = measured - duration
    if (abs(missing) > 30) return null
    return { (it - missing.coerceAtLeast(0.0)).coerceAtLeast(0.0) }
}

/** The first usable opening in an answer. One without a start begins with the video. */
fun readIntro(answer: JsonElement, duration: Double): Intro? {
    if (answer !is JsonObject) return null
    val parts = answer["intro"] as? JsonArray ?: return null
    fun JsonObject.seconds(name: String) = (get(name) as? JsonPrimitive)?.content?.toDoubleOrNull()?.div(1000)
    val fit = fitter(answer.seconds("group_duration_ms"), duration) ?: return null
    return parts.filterIsInstance<JsonObject>()
        .mapNotNull { part -> part.seconds("end_ms")?.let { Intro(fit(part.seconds("start_ms") ?: 0.0), fit(it)) } }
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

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
    return "https://api.theintrodb.org/v4/media?tmdb_id=$tmdb$which&duration_ms=${(duration * 1000).toLong()}"
}

/** The first usable opening in an answer. One without a start begins with the video. */
fun readIntro(answer: JsonElement, duration: Double): Intro? {
    val parts = (answer as? JsonObject)?.get("intro") as? JsonArray ?: return null
    fun JsonObject.seconds(name: String) = (get(name) as? JsonPrimitive)?.content?.toDoubleOrNull()?.div(1000)
    return parts.filterIsInstance<JsonObject>()
        .mapNotNull { part -> part.seconds("end_ms")?.let { Intro(part.seconds("start_ms") ?: 0.0, it) } }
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

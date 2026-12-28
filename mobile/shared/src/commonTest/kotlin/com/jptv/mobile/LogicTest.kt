package com.jptv.mobile

import com.jptv.mobile.data.ALL
import com.jptv.mobile.data.homeRecent
import com.jptv.mobile.data.AppData
import com.jptv.mobile.data.upToDate
import com.jptv.mobile.data.CardShape
import com.jptv.mobile.data.Appearance
import com.jptv.mobile.data.Catalog
import com.jptv.mobile.data.Category
import com.jptv.mobile.data.Episode
import com.jptv.mobile.data.FAVORITES
import com.jptv.mobile.data.Intro
import com.jptv.mobile.data.Item
import com.jptv.mobile.data.Kind
import com.jptv.mobile.data.LATEST
import com.jptv.mobile.data.Order
import com.jptv.mobile.data.Source
import com.jptv.mobile.data.SourceData
import com.jptv.mobile.data.SourceType
import com.jptv.mobile.data.addLatest
import com.jptv.mobile.data.addSource
import com.jptv.mobile.data.buildM3uLibrary
import com.jptv.mobile.data.categoryList
import com.jptv.mobile.data.homeRows
import com.jptv.mobile.data.inOrder
import com.jptv.mobile.data.introUrl
import com.jptv.mobile.data.lastAddedFavorites
import com.jptv.mobile.data.latestOf
import com.jptv.mobile.data.loadDetails
import com.jptv.mobile.data.loadGuide
import com.jptv.mobile.data.onAir
import com.jptv.mobile.data.normalizeServer
import com.jptv.mobile.data.parseAddress
import com.jptv.mobile.data.parsePairLink
import com.jptv.mobile.data.parseM3u
import com.jptv.mobile.data.parseLogin
import com.jptv.mobile.data.pickShow
import com.jptv.mobile.data.readIntro
import com.jptv.mobile.data.searchNames
import com.jptv.mobile.data.removeSource
import com.jptv.mobile.data.replaceSource
import com.jptv.mobile.data.resumePosition
import com.jptv.mobile.data.saveProgress
import com.jptv.mobile.data.searchItems
import com.jptv.mobile.data.seriesResume
import com.jptv.mobile.data.toEpisodes
import com.jptv.mobile.data.toItem
import com.jptv.mobile.data.togglePin
import com.jptv.mobile.data.webAddress
import com.jptv.mobile.player.formatTime
import com.jptv.mobile.player.nearEnd
import com.jptv.mobile.player.seekTarget
import com.jptv.mobile.player.slideBrightness
import com.jptv.mobile.text.Language
import com.jptv.mobile.text.Word
import com.jptv.mobile.text.episodeTitle
import com.jptv.mobile.ui.Theme
import com.jptv.mobile.ui.ThemeColor
import com.jptv.mobile.ui.look
import com.jptv.mobile.ui.lookColor
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

private fun movie(id: String, name: String = id) = Item(id, Kind.MOVIE, name, "1")
private fun series(id: String) = Item(id, Kind.SERIES, id, "1")

private val account = Source("a", SourceType.XTREAM, "A", server = "http://host:80", username = "u", password = "p w")

class LogicTest {
    @Test
    fun playlistIsSplitIntoChannelsMoviesAndSeries() {
        val library = buildM3uLibrary(
            parseM3u(
                """
                #EXTM3U
                #EXTINF:-1 tvg-logo="http://x/l.png" group-title="News, World",News One
                http://x/live/1.m3u8
                #EXTINF:-1 group-title="Action",Big Film
                http://x/movie/2.mkv
                #EXTINF:-1 group-title="Drama",The Show S01E02
                http://x/series/4.mp4
                #EXTINF:-1 group-title="Drama",The Show S01E01
                http://x/series/3.mp4
                #EXTINF:-1,Broken
                not a link
                """.trimIndent(),
            ),
        )
        val live = library.catalogs.getValue(Kind.LIVE)
        assertEquals("News One", live.items.single().name)
        assertEquals("News, World", live.categories.single().name)
        assertEquals("Big Film", library.catalogs.getValue(Kind.MOVIE).items.single().name)
        val show = library.catalogs.getValue(Kind.SERIES).items.single()
        assertEquals(listOf(1, 2), library.episodes.getValue(show.id).map { it.number })
    }

    @Test
    fun xtreamAnswersAreReadEvenWhenTypesVary() {
        assertEquals("http://host:8080", normalizeServer(" host:8080/player_api.php?username=x "))
        val raw = Json.parseToJsonElement("""{"stream_id": 7, "name": "Film", "category_id": 3, "container_extension": "mkv", "rating": 0}""")
        val item = toItem(account, Kind.MOVIE, raw.jsonObject)!!
        assertEquals("http://host:80/movie/u/p%20w/7.mkv", item.url)
        assertEquals("3", item.categoryId)
        assertNull(item.rating)
        val episodes = toEpisodes(
            account,
            Json.parseToJsonElement("""{"2":[{"id":"9","episode_num":"1","season":2}],"1":[{"id":"8","episode_num":1,"season":1}]}"""),
        )
        assertEquals(listOf("8", "9"), episodes.map { it.id })
    }

    @Test
    fun guideTitlesAreDecodedAndSorted() = runBlocking {
        val answer = Json.parseToJsonElement(
            """{"epg_listings":[
                {"title":"QsO8ecO8ayDEsHNrZW5kZXI=","start_timestamp":"200","stop_timestamp":"300"},
                {"title":"Plain title!","start_timestamp":100,"stop_timestamp":200},
                {"title":"QQ==","start_timestamp":"300","stop_timestamp":"300"}]}""",
        )
        val programs = loadGuide(account, Item("7", Kind.LIVE, "Seven", "1")) { url ->
            assertTrue("action=get_short_epg" in url && "stream_id=7" in url)
            answer
        }
        assertEquals(listOf("Plain title!", "Büyük İskender"), programs.map { it.title })
        assertEquals("Büyük İskender", programs.onAir(200)?.title)
        assertNull(programs.onAir(300))
    }

    @Test
    fun latestKeepsTwentyWithoutRepeats() {
        var data = SourceData()
        repeat(25) { data = data.addLatest(movie("$it")) }
        data = data.addLatest(movie("10"))
        assertEquals(20, data.latestOf(Kind.MOVIE).size)
        assertEquals("10", data.recent.first().id)
        assertEquals(1, data.recent.count { it.id == "10" })
        // Home shows no movies unless it is set to show everything.
        assertEquals(emptyList(), data.homeRecent(setOf(Kind.SERIES)))
        assertEquals("10", data.homeRecent(setOf(Kind.MOVIE, Kind.SERIES, Kind.LIVE)).first().id)
    }

    @Test
    fun homeShowsOnlySeriesByDefault() {
        var data = SourceData()
        data = data.addLatest(movie("m"))
        data = data.addLatest(series("a"))
        data = data.addLatest(series("b"))
        data = data.addLatest(series("a"))
        assertEquals(listOf("a", "b"), data.homeRecent(setOf(Kind.SERIES)).map { it.id })
        assertEquals(listOf("a", "b", "m"), data.homeRecent(setOf(Kind.MOVIE, Kind.SERIES, Kind.LIVE)).map { it.id })
        assertEquals(setOf(Kind.SERIES), AppData().recentKinds)
        assertEquals(listOf("m"), data.latestOf(Kind.MOVIE).map { it.id })
    }

    @Test
    fun categoriesStartWithBuiltInListsThenPins() {
        val categories = listOf(Category("1", "Action"), Category("2", "Drama"))
        val pinned = SourceData().togglePin(Kind.MOVIE, "2").pinned.getValue(Kind.MOVIE)
        assertEquals(listOf(ALL, FAVORITES, LATEST, "2", "1"), categoryList(categories, pinned).map { it.id })
    }

    @Test
    fun ordersByName() {
        val items = listOf("Rocky 10", "amber", "Élan", "[Harbor]", "Rocky 2").map { movie(it) }
        assertEquals(items, items.inOrder(null))
        assertEquals(listOf("amber", "Élan", "[Harbor]", "Rocky 2", "Rocky 10"), items.inOrder(Order.AZ).map { it.name })
        assertEquals(listOf("Rocky 10", "Rocky 2", "[Harbor]", "Élan", "amber"), items.inOrder(Order.ZA).map { it.name })
        assertEquals(listOf("اسم", "أمل", "باب"), listOf("باب", "أمل", "اسم").map { movie(it) }.inOrder(Order.AZ).map { it.name })
    }

    @Test
    fun ordersByDateWithUndatedTitlesLast() {
        val items = listOf(movie("9").copy(added = 50), movie("1"), movie("10").copy(added = 50), movie("5").copy(added = 90))
        assertEquals(listOf("9", "10", "5", "1"), items.inOrder(Order.OLDEST).map { it.id })
        assertEquals(listOf("5", "10", "9", "1"), items.inOrder(Order.NEWEST).map { it.id })
    }

    @Test
    fun resumeSkipsBarelyStartedAndFinished() {
        val data = SourceData().saveProgress("a", 3.0, 100.0).saveProgress("b", 50.0, 100.0).saveProgress("c", 99.0, 100.0)
        assertEquals(0.0, data.resumePosition("a"))
        assertEquals(50.0, data.resumePosition("b"))
        assertEquals(0.0, data.resumePosition("c"))
    }

    @Test
    fun finishedEpisodeMovesOnToTheNextOne() {
        val episodes = listOf(Episode("1", "One", 1, 1, "u1"), Episode("2", "Two", 1, 2, "u2"))
        val watched = SourceData(lastEpisode = mapOf("show" to "1")).saveProgress("1", 99.0, 100.0)
        assertEquals("2", watched.seriesResume("show", episodes)?.episode?.id)
        assertNull(SourceData().seriesResume("show", episodes))
    }

    @Test
    fun removingThePlaylistInUseChoosesAnother() {
        val data = AppData().addSource(account).addSource(account.copy(id = "b"))
        assertEquals("b", data.active?.id)
        assertEquals("a", data.removeSource("b").active?.id)
    }

    @Test
    fun aScannedCodeGivesALogin() {
        val fromLink = parseLogin("http://cf.example.ru/player_api.php?username=demo_user&password=demo_pass")!!
        assertEquals(Triple("http://cf.example.ru", "demo_user", "demo_pass"), Triple(fromLink.server, fromLink.username, fromLink.password))
        val fromM3u = parseLogin("http://host.example:8080/get.php?username=u&password=p%2Bq&type=m3u_plus")!!
        assertEquals(Triple("http://host.example:8080", "u", "p+q"), Triple(fromM3u.server, fromM3u.username, fromM3u.password))
        val fromStream = parseLogin("http://host.example/live/user1/pass1/123.ts")!!
        assertEquals(Triple("http://host.example", "user1", "pass1"), Triple(fromStream.server, fromStream.username, fromStream.password))
        val fromLines = parseLogin("host: http://cf.example.ru\nusername: demo_user\npassword: demo_pass")!!
        assertEquals(Triple("http://cf.example.ru", "demo_user", "demo_pass"), Triple(fromLines.server, fromLines.username, fromLines.password))
        assertNull(parseLogin("hello"))
        assertNull(parseLogin("http://host.example/list.m3u"))
    }

    @Test
    fun editingAPlaylistChangesItsDetailsInPlace() {
        val data = AppData().addSource(account).addSource(account.copy(id = "b", name = "Other"))
        val edited = data.replaceSource(account.copy(name = "Living room", username = "new"))
        assertEquals(listOf("Living room", "Other"), edited.sources.map { it.name })
        assertEquals("new", edited.sources.first().username)
        assertEquals("b", edited.active?.id)
    }

    @Test
    fun arabicSearchForgivesSpelling() {
        val items = listOf(movie("1", "أَحلام ٢٠٢٤"), movie("2", "Other"))
        assertEquals(listOf("1"), searchItems(items, "احلام 2024").map { it.id })
        assertTrue(searchItems(items, "").isEmpty())
    }

    @Test
    fun playerNumbers() {
        assertEquals("1:01:05", formatTime(3665.0))
        assertEquals(0.0, seekTarget(5.0, -10.0, 100.0))
        assertEquals(100.0, seekTarget(95.0, 10.0, 100.0))
        assertTrue(nearEnd(95.0, 100.0))
        assertFalse(nearEnd(50.0, 100.0))
    }

    @Test
    fun slidingUpIsBrighterAndDownIsDarker() {
        assertTrue(slideBrightness(0.5f, -100f, 1000f) > 0.5f)
        assertTrue(slideBrightness(0.5f, 100f, 1000f) < 0.5f)
        assertEquals(1f, slideBrightness(0.9f, -2000f, 1000f))
        assertEquals(0f, slideBrightness(0.1f, 2000f, 1000f))
    }

    @Test
    fun appearanceIsDarkUnlessLightWasChosen() {
        assertEquals(Appearance.DARK, AppData().appearance)
        // Saved by a version that had no light theme.
        val old = Json.decodeFromString<AppData>("""{"theme":"ruby"}""")
        assertEquals(Appearance.DARK, old.appearance)
    }

    @Test
    fun oldColorsBecomeTheClassicThemeInThatColor() {
        fun saved(json: String) = Json.decodeFromString<AppData>(json).let { it.look to it.lookColor }
        assertEquals(Theme.CLASSIC to ThemeColor.RED, saved("""{"theme":"ruby"}"""))
        assertEquals(Theme.CLASSIC to ThemeColor.BLUE, saved("""{"theme":"sapphire"}"""))
        assertEquals(Theme.CLASSIC to ThemeColor.GOLD, saved("{}"))
        assertEquals(Theme.CINEMA to ThemeColor.BLUE, saved("""{"theme":"cinema","color":"blue"}"""))
        // Two themes were replaced by others.
        assertEquals(Theme.ONYX to ThemeColor.GREEN, saved("""{"theme":"press","color":"red"}"""))
        assertEquals(Theme.VIOLET to ThemeColor.VIOLET, saved("""{"theme":"royal","color":"gold"}"""))
        // This one was designed for tall cards, so it starts with them.
        assertEquals(AppData(theme = "gallery", color = "blue", cardShape = CardShape.TALL), Json.decodeFromString<AppData>("""{"theme":"aurora","color":"red"}""").upToDate())
        assertEquals(Theme.GALLERY to ThemeColor.RED, saved("""{"theme":"gallery","color":"red"}"""))
    }

    @Test
    fun onlyFavoritesAmongTheLastAddedCanBeNew() {
        val shows = (1..25).map { series("$it").copy(added = it.toLong()) }
        val old = shows.first()
        val saved = SourceData(favorites = listOf(old, shows.last()), recent = listOf(old))
        val rows = homeRows(mapOf(Kind.SERIES to Catalog(listOf(Category("1", "Drama")), shows)), saved)
        // The old one is on Home too, but only because it was opened.
        assertTrue(rows.first().items.contains(old))
        assertEquals(listOf("25"), lastAddedFavorites(rows, saved).map { it.id })
    }

    @Test
    fun aTabTakesOnlyWebsites() {
        assertEquals("https://example.com", webAddress(" example.com ")?.trimEnd('/'))
        assertEquals("http://example.com/films?a=1", webAddress("http://example.com/films?a=1"))
        assertEquals("http://192.168.1.5:8096/web", webAddress("192.168.1.5:8096/web"))
        for (typed in listOf("", "films", "my films.com", "javascript:alert(1)", "file:///etc/passwd", "data:text/html,x")) {
            assertNull(webAddress(typed), typed)
        }
    }

    @Test
    fun trailersAndTmdbNumbersAreReadHoweverTheyAreSent() = runBlocking {
        suspend fun details(info: String) = loadDetails(account, movie("1")) { Json.parseToJsonElement("""{"info":$info}""") }
        val id = "aqz-KE-bpKQ"
        for (sent in listOf(id, "https://www.youtube.com/watch?v=$id&t=3", "https://youtu.be/$id", "https://www.youtube.com/embed/$id")) {
            assertEquals(id, details("""{"youtube_trailer":"$sent"}""").trailer)
        }
        assertNull(details("""{"youtube_trailer":""}""").trailer)
        assertNull(details("""{"youtube_trailer":"https://vimeo.com/12345678901"}""").trailer)
        assertEquals("27205", details("""{"tmdb_id":27205}""").tmdb)
        assertEquals("1396", details("""{"tmdb":"1396"}""").tmdb)
        assertNull(details("""{"tmdb_id":""}""").tmdb)
        assertEquals("1396", details("""{"tmdb_id":"","tmdb":"1396"}""").tmdb)
    }

    @Test
    fun aSeriesIsFoundByNameOnlyWhenItIsSure() {
        assertEquals(listOf("EN - Friends", "Friends"), searchNames("EN - Friends (1994) [4K]"))
        assertEquals(listOf("Bab Al-Hara"), searchNames("|AR| Bab Al-Hara"))
        fun show(name: String, year: Int, id: Int) = """{"show":{"name":"$name","premiered":"$year-01-01","externals":{"thetvdb":$id}}}"""
        fun pick(name: String, year: Int?, vararg shows: String) = pickShow(Json.parseToJsonElement(shows.joinToString(",", "[", "]")), name, year)
        val friends = arrayOf(show("Friends", 1994, 1), show("Friends", 2002, 2))
        assertEquals("1", pick("Friends", 1995, *friends))
        assertNull(pick("Friends", null, *friends))
        assertEquals("4", pick("Kurulus Osman", null, show("Kuruluş: Osman", 2019, 4)))
        assertEquals("5", pick("Cesky Pribeh zryzuts", null, show("Český Příběh źřýżüţś", 2019, 5)))
        assertEquals("7", pick("Money Heist", 2017, show("La Casa de Papel", 2017, 7), show("Berlin", 2023, 8)))
        assertNull(pick("Money Heist", null, show("Something Else", 2017, 9)))
    }

    @Test
    fun anIntroIsUsedOnlyWhenItMakesSense() {
        fun read(json: String) = readIntro(Json.parseToJsonElement(json), 2880.0)
        assertEquals(Intro(314.499, 331.126), read("""{"intro":[{"start_ms":314499,"end_ms":331126}]}"""))
        assertEquals(Intro(0.0, 38.0), read("""{"intro":[{"start_ms":null,"end_ms":38000}]}"""))
        for (json in listOf("{}", "[]", """{"intro":[]}""", """{"intro":[{"start_ms":null,"end_ms":null}]}""", """{"intro":[{"start_ms":0,"end_ms":9000000}]}""")) {
            assertNull(read(json), json)
        }
        assertTrue(introUrl("tmdb_id=1396", Episode("e", "E", 1, 2, "u"), 2880.0).endsWith("tmdb_id=1396&season=1&episode=2&duration_ms=2880000"))
        assertTrue(introUrl("tmdb_id=27205", null, 8880.0).endsWith("tmdb_id=27205&duration_ms=8880000"))
    }

    @Test
    fun theTvCodeIsOnlyAcceptedForHomeAddresses() {
        val link = parsePairLink("jptv://pair?host=192.168.1.20&port=8765&token=abc&name=LG%20TV")!!
        assertEquals("LG TV", link.name)
        assertEquals("abc", link.token)
        assertNull(parsePairLink("jptv://pair?host=203.0.113.9&token=abc"))
        assertNull(parsePairLink("jptv://pair?host=evil.example.com&token=abc"))
        assertNull(parsePairLink("https://pair?host=192.168.1.20&token=abc"))
        assertEquals("10.0.0.5" to 8765, parseAddress(" 10.0.0.5 "))
        assertEquals("192.168.1.20" to 9000, parseAddress("192.168.1.20:9000"))
        assertNull(parseAddress("8.8.8.8"))
    }

    @Test
    fun wordsAreFilledInForBothLanguages() {
        assertEquals("Season 2", Word.SEASON.text(Language.EN, "n" to 2))
        assertEquals("الموسم 2", Word.SEASON.text(Language.AR, "n" to 2))
    }

    @Test
    fun episodeTagsInTitlesAreArabicOnlyInArabic() {
        assertEquals("Show S02E02 - Pilot", episodeTitle("Show S02E02 - Pilot", Language.EN))
        assertEquals("Show (الموسم ٢) (الحلقة ٢) - Pilot", episodeTitle("Show S02E02 - Pilot", Language.AR))
        assertEquals("Apollo 13", episodeTitle("Apollo 13", Language.AR))
    }
}

package painel.integracao

import org.junit.jupiter.api.Test
import painel.apoio.Integracao
import painel.apoio.ItemFalso
import painel.apoio.rss
import painel.apoio.yahoo
import painel.features.indices.service.Periodo
import painel.infrastructure.Fontes
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.util.concurrent.CompletableFuture
import java.util.concurrent.atomic.AtomicInteger
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class MercadoTest : Integracao() {
    private val nada = Duration.ZERO
    private fun guardar(fontes: Fontes, chave: String, validade: Duration, carregar: () -> Int) = fontes.comCache<Int>(chave, validade) { carregar() }?.dados

    @Test
    fun `índices trazem os do mercado e os ativos que a pessoa tem, e não os que já vendeu`() {
        chamar("POST", "/operacoes", compra)
        chamar("POST", "/operacoes", compra + ("ticker" to "VEND3"))
        chamar("POST", "/operacoes", compra + ("ticker" to "VEND3") + ("tipo" to "venda"))
        val r = ler("/indices?periodo=1a")
        assertEquals(0, r.path("falhas").size())
        assertEquals(listOf("selic", "ipca", "ibovespa", "ibrx100", "bitcoin", "dolar", "sp500", "TEST3"), r.path("indices").textos("id"))
        r.path("indices").forEach { assertEquals(r.path("datas").size(), it.path("valores").size()) }
        val (selic, ipca) = r.path("indices").toList()
        assertEquals(13.75, selic.path("atual").asDouble())
        assertEquals(6.17, ipca.path("atual").asDouble(), 0.05) // 0,5% ao mês por 12 meses
        assertTrue(internet.pedidos.any { "TEST3.SA" in it })
        assertFalse(internet.pedidos.any { "VEND3" in it })
        assertEquals(400, chamar("GET", "/indices?periodo=99a").status)
    }

    @Test
    fun `uma fonte fora do ar não derruba as outras`() {
        internet.derrubar("BVSP")
        internet.trocar("mercadobitcoin", "<html>erro</html>")
        val r = recemLigado().indices.listar(Periodo.UM_ANO)
        assertEquals(listOf("Ibovespa", "Bitcoin"), r.falhas)
        assertEquals(5, r.indices.size)
    }

    @Test
    fun `tudo fora do ar ainda responde, e as taxas vêm nulas`() {
        internet.derrubar(".")
        val b = recemLigado()
        assertEquals(7, b.indices.listar(Periodo.UM_ANO).falhas.size)
        assertEquals("""{"selic":null,"cdi":null,"ipca12m":null}""", json.writeValueAsString(b.indices.taxas()))
        assertNull(b.focus.ler())
    }

    @Test
    fun `taxas anualizadas para as calculadoras`() {
        val t = recemLigado().indices.taxas()
        assertEquals(13.75, t.selic)
        assertEquals(13.42, t.cdi!!, 0.05) // 0,05% ao dia em 252 dias úteis
    }

    @Test
    fun `cache - não busca de novo dentro da validade, nem depois de reiniciar o backend`() {
        recemLigado().indices.listar(Periodo.UM_ANO)
        val n = internet.pedidos.size
        recemLigado().indices.listar(Periodo.CINCO_ANOS)
        assertEquals(n, internet.pedidos.size)
    }

    @Test
    fun `cache vencido - troca pelo novo ou, sem a fonte, mostra o último e avisa`() {
        recemLigado().indices.listar(Periodo.UM_ANO)
        vencerCache()
        internet.derrubar("BVSP")
        internet.trocar("BRL%3DX", yahoo(10.0, 77.0))
        val r = recemLigado().indices.listar(Periodo.UM_ANO).indices.associateBy { it.id }
        assertTrue(r.getValue("ibovespa").antigo)
        assertFalse(r.getValue("dolar").antigo)
        assertEquals(77.0, r.getValue("dolar").atual)
    }

    @Test
    fun `cache em formato que não entendo é buscado de novo`() {
        db.sql("INSERT INTO cache_externo (chave, dados) VALUES ('a', '{\"velho\":1}')").update()
        assertEquals(7, guardar(recemLigado().fontes, "a", Duration.ofHours(1)) { 7 })
    }

    @Test
    fun `pedidos iguais ao mesmo tempo viram um, e uma falha não é repetida em seguida`() {
        val fontes = recemLigado().fontes
        val vezes = AtomicInteger()
        val juntos = List(3) { CompletableFuture.supplyAsync { guardar(fontes, "a", Duration.ofMinutes(1)) { Thread.sleep(200); vezes.incrementAndGet() } } }
        assertEquals(listOf(1, 1, 1), juntos.map { it.join() })
        repeat(2) { assertNull(guardar(fontes, "b", nada) { vezes.incrementAndGet(); error("x") }) }
        assertEquals(2, vezes.get())
    }

    @Test
    fun `Focus traz só a coleta mais recente, por ano`() = assertEquals(
        """{"data":"2026-01-02","selic":[{"ano":2026,"valor":12.0},{"ano":2027,"valor":10.0}],"ipca":[{"ano":2026,"valor":5.0},{"ano":2027,"valor":4.0}],"antigo":false}""",
        ler("/focus").toString())

    @Test
    fun `ao ligar, busca o Focus mesmo com o cache válido, e se falhar vale o guardado`() {
        recemLigado().focus.ler()
        recemLigado().focus.ler()
        assertEquals(2, internet.pedidos.size) // Selic e IPCA, uma vez só
        assertFalse(recemLigado().focus.ler(agora = true)!!.antigo)
        assertEquals(4, internet.pedidos.size)
        internet.derrubar("olinda")
        assertTrue(recemLigado().focus.ler(agora = true)!!.antigo)
    }

    @Test
    fun `notícias separam Brasil de bitcoin, descartam o resto e marcam os meus ativos`() {
        chamar("POST", "/operacoes", compra + ("nome" to "INDUSTRIAS TESOURO S.A."))
        val r = ler("/noticias")
        assertEquals(0, r.path("falhas").size())
        assertEquals(setOf("bitcoin|Livecoins|Bitcoin cai no fim do ano|[]", "brasil|InfoMoney|Ibovespa sobe “de leve”|[]", "brasil|InvestNews|Tesouro muda regra|[\"TEST3\"]"),
            r.path("noticias").toList().map { "${it.path("tema").asString()}|${it.path("fonte").asString()}|${it.path("titulo").asString()}|${it.path("ativos")}" }.toSet())
        assertContains(r.path("noticias").path(0).path("publicadaEm").asString(), Regex("^\\d{4}-\\d{2}-\\d{2}T.*Z$"))
    }

    @Test
    fun `notícias - guarda as que já saíram do feed, joga fora as velhas e avisa site fora do ar`() {
        recemLigado().noticias.listar()
        vencerCache()
        internet.derrubar("livecoins")
        internet.trocar("infomoney\\.com\\.br/feed", rss(
            ItemFalso("Dólar cai", "https://www.infomoney.com.br/novo/", listOf("Mercados")),
            ItemFalso("Bolsa de um mês atrás", "https://www.infomoney.com.br/velho/", listOf("Mercados"), Instant.now() - Duration.ofDays(30))))
        val r = recemLigado().noticias.listar()
        assertEquals(setOf("Dólar cai", "Ibovespa sobe “de leve”", "Tesouro muda regra", "Bitcoin cai no fim do ano"), r.noticias.map { it.titulo }.toSet())
        assertEquals(listOf("Livecoins"), r.falhas)
    }

    @Test
    fun `meu dia usa os preços da internet, sem fechamento gravado`() {
        chamar("POST", "/operacoes", compra)
        chamar("POST", "/operacoes", compra + ("ticker" to "SEMP3"))
        internet.trocar("TEST3", yahoo(10.0, 11.0))
        internet.derrubar("SEMP3")
        val r = ler("/meu-dia")
        assertEquals(10.0, r.path("variacao").asDouble(), 0.001)
        assertEquals(listOf("TEST3"), r.path("ativos").textos("ticker"))
        assertEquals("""["SEMP3"]""", r.path("semPreco").toString())
        assertNotNull(r.path("ibovespaPct").asDouble())
    }

    @Test
    fun `comparação - o mesmo dinheiro no CDI e no Ibovespa`() {
        val ontem = LocalDate.now().minusDays(1)
        val antes = LocalDate.now().minusDays(100)
        chamar("POST", "/operacoes", compra + ("data" to "$antes") + ("quantidade" to 100))
        assertEquals("""{"comparacao":null}""", ler("/comparacao").toString()) // ainda sem preço
        chamar("POST", "/fechamentos", mapOf("data" to "$ontem", "cotacoes" to listOf(mapOf("ticker" to "TEST3", "preco" to 11))))
        chamar("POST", "/proventos", mapOf("data" to "$ontem", "ticker" to "TEST3", "tipo" to "Dividendo", "valor" to 20))
        val c = ler("/comparacao").path("comparacao")
        assertEquals(120.0, c.path("carteira").asDouble(), 0.001) // 100 de valorização + 20 de rendimento
        assertEquals(50.8, c.path("cdi").asDouble(), 1.5) // 0,05% ao dia por 99 dias sobre R$ 1.000
        assertEquals("$antes", c.path("desde").asString())
        assertTrue(c.path("ibovespa").asDouble() > 0)
    }
}

package painel.apoio

import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Tag
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.beans.factory.annotation.Value
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.boot.test.web.server.LocalServerPort
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.context.annotation.Primary
import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.test.util.ReflectionTestUtils
import org.springframework.test.context.ActiveProfiles
import painel.features.ativos.service.AtivosService
import painel.features.focus.service.FocusService
import painel.features.indices.service.IndicesService
import painel.features.noticias.service.NoticiasService
import painel.infrastructure.Fontes
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Clock

data class Resposta(val status: Int, val corpo: JsonNode)

@TestConfiguration
class SemInternet {
    @Bean @Primary fun internetFalsa() = InternetFalsa()
    @Bean @Primary fun bancoFalso() = BancoFalso()
}

/** A API inteira, com Postgres de verdade e sem internet. O banco começa vazio em cada teste. */
@Tag("integracao")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = ["server.port=0", "painel.seed="])
@ActiveProfiles("teste")
@Import(SemInternet::class)
abstract class Integracao {
    @Autowired lateinit var db: JdbcClient
    @Autowired lateinit var json: JsonMapper
    @Autowired lateinit var internet: InternetFalsa
    @Autowired lateinit var banco: BancoFalso
    @Autowired private lateinit var ativos: AtivosService
    @Autowired private lateinit var relogio: Clock
    @Autowired private lateinit var fontes: Fontes
    @LocalServerPort var porta = 0

    @BeforeEach
    fun bancoLimpo(@Value("\${spring.datasource.url}") url: String) {
        // Trava: os testes apagam tudo. Só rodam no banco feito para isso.
        check(url.endsWith("/painel_teste")) { "Os testes só rodam no banco painel_teste." }
        db.sql("TRUNCATE ativos, operacoes, proventos, fechamentos, cotacoes, seeds_aplicadas, atualizacoes_do_claude, atualizacoes_automaticas, proventos_do_banco, renda_fixa, renda_fixa_valores, renda_fixa_lancamentos, renda_fixa_conferidos, taxas_dos_cofrinhos, contas_do_banco, lancamentos_do_banco, categorias_escolhidas, limites_de_gasto, investimentos_desligados, negocios_da_corretora, posicoes_na_corretora, cache_externo RESTART IDENTITY CASCADE").update()
        internet.recomecar()
        banco.recomecar()
        // Uma fonte derrubada em um teste ficaria de castigo no próximo.
        (ReflectionTestUtils.getField(fontes, "falhouEm") as MutableMap<*, *>).clear()
    }

    fun chamar(metodo: String, caminho: String, corpo: Any? = null): Resposta {
        val bytes = when (corpo) { null -> ByteArray(0); is ByteArray -> corpo; is String -> corpo.toByteArray(); else -> json.writeValueAsBytes(corpo) }
        val pedido = HttpRequest.newBuilder(URI("http://127.0.0.1:$porta/api$caminho"))
            .method(metodo, if (corpo == null) HttpRequest.BodyPublishers.noBody() else HttpRequest.BodyPublishers.ofByteArray(bytes))
            .header("Content-Type", if (corpo is ByteArray) "application/octet-stream" else "application/json").build()
        val r = HttpClient.newHttpClient().send(pedido, HttpResponse.BodyHandlers.ofString())
        return Resposta(r.statusCode(), json.readTree(r.body().ifEmpty { "null" }))
    }
    fun ler(caminho: String) = chamar("GET", caminho).corpo

    /** Como se o backend tivesse acabado de ligar: sem nada na memória, só com o que está no banco. */
    fun recemLigado() = Ligado(Fontes(db, internet, json))
    inner class Ligado(val fontes: Fontes) {
        val indices = IndicesService(fontes, ativos, relogio)
        val focus = FocusService(fontes)
        val noticias = NoticiasService(fontes, ativos)
    }
    fun vencerCache() { db.sql("UPDATE cache_externo SET atualizado_em = now() - interval '2 days'").update() }

    val compra = mapOf("data" to "2026-01-05", "ticker" to "TEST3", "nome" to "Empresa Teste", "tipo" to "compra", "quantidade" to 10, "precoUnitario" to 10)
    fun JsonNode.textos(campo: String) = toList().map { it.path(campo).asString() }
}

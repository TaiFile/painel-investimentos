package painel.infrastructure

import org.slf4j.LoggerFactory
import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Component
import tools.jackson.core.JacksonException
import tools.jackson.core.type.TypeReference
import tools.jackson.databind.json.JsonMapper
import java.time.Duration
import java.time.Instant
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap

/** [antigo]: a fonte falhou agora; estes dados são da última vez que deu certo. */
data class Guardado<T>(val dados: T, val antigo: Boolean)

/** Guarda no Postgres o que vem de fora. Se a fonte cair, devolve o último resultado bom. */
@Component
class Fontes(private val db: JdbcClient, private val internet: Internet, private val json: JsonMapper) {
    private val log = LoggerFactory.getLogger(javaClass)
    private val emAndamento = ConcurrentHashMap<String, CompletableFuture<Guardado<*>?>>()
    private val falhouEm = ConcurrentHashMap<String, Instant>()

    fun baixar(url: String) = internet.baixar(url)

    /**
     * null quando a fonte falhou e nunca respondeu antes. Pedidos iguais ao mesmo tempo viram um só.
     * [carregar] recebe o que já estava guardado.
     */
    final inline fun <reified T : Any> comCache(chave: String, validade: Duration, noinline carregar: (T?) -> T): Guardado<T>? =
        comCache(chave, validade, object : TypeReference<T>() {}, carregar)

    @Suppress("UNCHECKED_CAST") // a mesma chave é sempre lida com o mesmo tipo
    fun <T : Any> comCache(chave: String, validade: Duration, tipo: TypeReference<T>, carregar: (T?) -> T): Guardado<T>? {
        val meu = CompletableFuture<Guardado<*>?>()
        val deOutro = emAndamento.putIfAbsent(chave, meu)
        if (deOutro != null) return deOutro.join() as Guardado<T>?
        try {
            return buscar(chave, validade, tipo, carregar).also { meu.complete(it) }
        } catch (e: Throwable) {
            meu.completeExceptionally(e)
            throw e
        } finally {
            emAndamento.remove(chave)
        }
    }

    private fun <T : Any> buscar(chave: String, validade: Duration, tipo: TypeReference<T>, carregar: (T?) -> T): Guardado<T>? {
        val agora = Instant.now()
        val linha = db.sql("SELECT dados, atualizado_em FROM cache_externo WHERE chave = ?").param(chave)
            .query { r, _ -> ler(chave, r.getString("dados"), tipo) to r.getTimestamp("atualizado_em").toInstant() }.optional().orElse(null)
        val dados = linha?.first
        val ultimo = dados?.let { Guardado(it, antigo = true) }

        if (dados != null && linha.second + validade > agora) return Guardado(dados, antigo = false)
        if (falhouEm[chave]?.let { it + ESPERA_APOS_FALHA > agora } == true) return ultimo
        return try {
            val novos = carregar(dados)
            db.sql("""INSERT INTO cache_externo (chave, dados) VALUES (?, ?::jsonb)
                      ON CONFLICT (chave) DO UPDATE SET dados = EXCLUDED.dados, atualizado_em = now()""")
                .params(chave, json.writeValueAsString(novos)).update()
            falhouEm.remove(chave)
            Guardado(novos, antigo = false)
        } catch (e: Exception) {
            falhouEm[chave] = agora
            log.warn("Fonte externa {}: {}", chave, e.message ?: e.javaClass.simpleName)
            ultimo
        }
    }

    /** Um formato que mudou entre versões não é erro: basta buscar de novo. */
    private fun <T : Any> ler(chave: String, dados: String, tipo: TypeReference<T>): T? =
        try { json.readValue(dados, tipo) } catch (e: JacksonException) { log.warn("Cache {} ilegível: vou buscar de novo.", chave); null }

    private companion object { val ESPERA_APOS_FALHA: Duration = Duration.ofMinutes(2) }
}

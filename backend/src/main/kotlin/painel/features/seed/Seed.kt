package painel.features.seed

import jakarta.validation.Valid
import jakarta.validation.constraints.Size
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.SmartInitializingSingleton
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Profile
import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Component
import org.springframework.stereotype.Service
import painel.common.Classe
import painel.common.EmMaiusculas
import painel.common.Entrada
import painel.common.Ticker
import painel.features.ativos.AtivosService
import painel.features.fechamentos.FechamentosService
import painel.features.fechamentos.NovoFechamento
import painel.features.operacoes.NovaOperacao
import painel.features.operacoes.OperacoesService
import painel.features.proventos.NovoProvento
import painel.features.proventos.ProventosService
import painel.infrastructure.Escrita
import painel.infrastructure.existe
import tools.jackson.databind.annotation.JsonDeserialize
import java.nio.file.Path
import kotlin.io.path.exists
import kotlin.io.path.readText

data class AtivoDaSeed(
    @field:Ticker @param:JsonDeserialize(using = EmMaiusculas::class) val ticker: String,
    @field:Size(min = 2, max = 120) val nome: String,
    val classe: Classe,
)
/** Usa as mesmas classes da API: uma seed inválida é recusada como qualquer pedido. */
data class ArquivoDeSeed(
    val ativos: List<@Valid AtivoDaSeed>,
    val operacoes: List<@Valid NovaOperacao>,
    val proventos: List<@Valid NovoProvento> = emptyList(),
    val fechamentos: List<@Valid NovoFechamento> = emptyList(),
)

@Service
class SeedService(
    private val db: JdbcClient, private val escrita: Escrita, private val entrada: Entrada, private val ativos: AtivosService,
    private val operacoes: OperacoesService, private val proventos: ProventosService, private val fechamentos: FechamentosService,
) {
    /**
     * Carrega uma seed uma única vez, e só em banco vazio. Entra tudo ou nada:
     * se um item for inválido, nenhum é gravado. Devolve a frase que vai para o log.
     */
    fun aplicar(arquivo: String, pasta: Path): String {
        if (arquivo.isEmpty()) return "Seed: nenhuma configurada."
        require(Regex("""[\w.-]+\.json""").matches(arquivo)) { "SEED deve ser o nome de um .json da pasta seeds: $arquivo" }
        val caminho = pasta.resolve(arquivo)
        if (!caminho.exists()) return "Seed: $arquivo não existe. O painel começa vazio."
        val s = entrada.ler(entrada.json.readTree(caminho.readText()), ArquivoDeSeed::class.java)

        return escrita.umaPorVez {
            if (db.sql("SELECT 1 FROM seeds_aplicadas WHERE arquivo = ?").param(arquivo).existe()) return@umaPorVez "Seed: $arquivo já foi aplicada antes."
            if (!ativos.nenhumCadastrado()) return@umaPorVez "Seed: o banco já tem dados. Nada foi alterado."

            s.ativos.forEach { ativos.garantir(it.ticker, it.nome, it.classe) }
            s.operacoes.sortedBy { it.data }.forEach(operacoes::registrar)
            s.proventos.forEach(proventos::registrar)
            s.fechamentos.forEach(fechamentos::registrar)
            db.sql("INSERT INTO seeds_aplicadas (arquivo) VALUES (?)").param(arquivo).update()
            "Seed: $arquivo aplicada (${s.operacoes.size} operações, ${s.fechamentos.size} fechamentos)."
        }
    }
}

/** Roda depois das migrações e antes de a API abrir a porta. */
@Component
@Profile("!mcp")
class SeedAoLigar(
    private val seed: SeedService,
    @param:Value("\${painel.seed}") private val arquivo: String,
    @param:Value("\${painel.pasta-seeds}") private val pasta: String,
) : SmartInitializingSingleton {
    override fun afterSingletonsInstantiated() = LoggerFactory.getLogger(javaClass).info(seed.aplicar(arquivo, Path.of(pasta)))
}

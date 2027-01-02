package painel.features.carteira.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.common.Classe
import painel.features.ativos.dto.Ativo
import painel.features.fechamentos.dto.Resumo
import painel.features.operacoes.dto.TipoOperacao
import painel.infrastructure.dia
import tools.jackson.databind.json.JsonMapper
import java.time.LocalDate

data class LinhaOperacao(val data: LocalDate, val ticker: String, val tipo: TipoOperacao, val quantidade: Double, val centavos: Long)
data class LinhaCotacao(val data: LocalDate, val ticker: String, val centavos: Long, val centavosAnterior: Long?)
data class LinhaProvento(val data: LocalDate, val centavos: Long)
data class LinhaFechamento(val data: LocalDate, val ibovespaPct: Double?, val resumo: Resumo?)
data class Dados(
    val ativos: List<Ativo>,
    val operacoes: List<LinhaOperacao>,
    val proventos: List<LinhaProvento>,
    val fechamentos: List<LinhaFechamento>,
    val cotacoes: List<LinhaCotacao>,
    val desligados: List<String> = emptyList(),
)

@Repository
class CarteiraRepository(private val db: JdbcClient, private val json: JsonMapper) {
    /** Os códigos que a pessoa desligou nas configurações. */
    fun desligados(): List<String> = db.sql("SELECT id FROM investimentos_desligados JOIN ativos ON ticker = id ORDER BY id").query { r, _ -> r.getString(1) }.list()

    /** Sem os desligados, a não ser que [comDesligados]. No mesmo dia, compras entram antes das vendas. */
    fun operacoes(comDesligados: Boolean = false): List<LinhaOperacao> = db.sql("SELECT data, ticker, tipo, quantidade, centavos FROM operacoes WHERE $LIGADOS ORDER BY data, tipo, id").param(comDesligados)
        .query { r, _ -> LinhaOperacao(r.dia("data"), r.getString("ticker"), TipoOperacao.de(r.getString("tipo")), r.getDouble("quantidade"), r.getLong("centavos")) }.list()

    private fun proventos(comDesligados: Boolean): List<LinhaProvento> = db.sql("SELECT data, centavos FROM proventos WHERE $LIGADOS ORDER BY data").param(comDesligados)
        .query { r, _ -> LinhaProvento(r.dia("data"), r.getLong("centavos")) }.list()

    fun dados(comDesligados: Boolean = false) = Dados(
        ativos = db.sql("SELECT ticker, nome, classe FROM ativos")
            .query { r, _ -> Ativo(r.getString("ticker"), r.getString("nome"), Classe.de(r.getString("classe"))) }.list(),
        operacoes = operacoes(comDesligados),
        proventos = proventos(comDesligados),
        fechamentos = db.sql("SELECT data, ibovespa_pct, resumo FROM fechamentos ORDER BY data")
            .query { r, _ -> LinhaFechamento(r.dia("data"), r.getObject("ibovespa_pct") as Double?, r.getString("resumo")?.let { json.readValue(it, Resumo::class.java) }) }.list(),
        cotacoes = db.sql("SELECT data, ticker, centavos, centavos_anterior FROM cotacoes ORDER BY data")
            .query { r, _ -> LinhaCotacao(r.dia("data"), r.getString("ticker"), r.getLong("centavos"), r.getObject("centavos_anterior") as Long?) }.list(),
        desligados = desligados(),
    )

    private companion object { const val LIGADOS = "(? OR ticker NOT IN (SELECT id FROM investimentos_desligados))" }
}

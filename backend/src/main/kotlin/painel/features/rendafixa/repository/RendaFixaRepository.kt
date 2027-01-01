package painel.features.rendafixa.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.features.rendafixa.dto.TipoAplicacao
import painel.features.rendafixa.dto.TipoLancamento
import painel.infrastructure.dia
import java.time.LocalDate

data class LinhaAplicacao(
    val id: String, val tipo: TipoAplicacao, val instituicao: String, val nome: String, val taxa: String? = null, val vencimento: LocalDate? = null,
    val historicoDesde: LocalDate? = null,
)
/** Quanto do CDI o cofrinho rende a partir de [desde]. */
data class LinhaTaxa(val aplicacao: String, val desde: LocalDate, val percentual: Double, val limiteCentavos: Long? = null)
data class LinhaValor(val aplicacao: String, val data: LocalDate, val centavos: Long, val quantidade: Double?)
data class LinhaLancamento(val transacao: String, val aplicacao: String, val data: LocalDate, val tipo: TipoLancamento, val centavos: Long, val quantidade: Double? = null)

@Repository
class RendaFixaRepository(private val db: JdbcClient) {
    /** Sem as que a pessoa desligou, a não ser que [comDesligadas]. */
    fun ativas(comDesligadas: Boolean = false): List<LinhaAplicacao> = db.sql("SELECT * FROM renda_fixa WHERE ativa AND (? OR id NOT IN (SELECT id FROM investimentos_desligados)) ORDER BY tipo DESC, instituicao, nome").param(comDesligadas).query { r, _ ->
        LinhaAplicacao(r.getString("id"), TipoAplicacao.entries.first { it.texto == r.getString("tipo") }, r.getString("instituicao"), r.getString("nome"),
            r.getString("taxa"), r.getObject("vencimento", LocalDate::class.java), r.getObject("historico_desde", LocalDate::class.java))
    }.list()

    fun valores(): List<LinhaValor> = db.sql("SELECT * FROM renda_fixa_valores ORDER BY data")
        .query { r, _ -> LinhaValor(r.getString("aplicacao"), r.dia("data"), r.getLong("centavos"), r.getBigDecimal("quantidade")?.toDouble()) }.list()

    fun lancamentos(): List<LinhaLancamento> = db.sql("SELECT * FROM renda_fixa_lancamentos ORDER BY data").query { r, _ ->
        LinhaLancamento(r.getString("transacao"), r.getString("aplicacao"), r.dia("data"), TipoLancamento.entries.first { it.texto == r.getString("tipo") }, r.getLong("centavos"), r.getBigDecimal("quantidade")?.toDouble())
    }.list()

    fun conferidos(): List<LinhaValor> = db.sql("SELECT * FROM renda_fixa_conferidos")
        .query { r, _ -> LinhaValor(r.getString("aplicacao"), r.dia("data"), r.getLong("centavos"), null) }.list()

    fun taxas(): List<LinhaTaxa> = db.sql("SELECT * FROM taxas_dos_cofrinhos ORDER BY desde")
        .query { r, _ -> LinhaTaxa(r.getString("aplicacao"), r.dia("desde"), r.getDouble("percentual"), r.getLong("limite_centavos").takeIf { !r.wasNull() }) }.list()

    fun desativarTodas() { db.sql("UPDATE renda_fixa SET ativa = false").update() }

    fun salvar(a: LinhaAplicacao) {
        db.sql("""INSERT INTO renda_fixa (id, tipo, instituicao, nome, taxa, vencimento, historico_desde) VALUES (?, ?, ?, ?, ?, ?::date, ?::date)
                  ON CONFLICT (id) DO UPDATE SET instituicao = EXCLUDED.instituicao, nome = EXCLUDED.nome, taxa = EXCLUDED.taxa, vencimento = EXCLUDED.vencimento,
                    historico_desde = least(renda_fixa.historico_desde, EXCLUDED.historico_desde), ativa = true""")
            .params(listOf(a.id, a.tipo.texto, a.instituicao, a.nome, a.taxa, a.vencimento, a.historicoDesde)).update()
    }

    fun salvar(v: LinhaValor) {
        db.sql("""INSERT INTO renda_fixa_valores (aplicacao, data, centavos, quantidade) VALUES (?, ?, ?, ?::numeric)
                  ON CONFLICT (aplicacao, data) DO UPDATE SET centavos = EXCLUDED.centavos, quantidade = EXCLUDED.quantidade""")
            .params(listOf(v.aplicacao, v.data, v.centavos, v.quantidade)).update()
    }

    fun salvar(l: LinhaLancamento) {
        db.sql("INSERT INTO renda_fixa_lancamentos (transacao, aplicacao, data, tipo, centavos, quantidade) VALUES (?, ?, ?, ?, ?, ?::numeric) ON CONFLICT (transacao) DO NOTHING")
            .params(listOf(l.transacao, l.aplicacao, l.data, l.tipo.texto, l.centavos, l.quantidade)).update()
    }

    fun ehCofrinho(id: String): Boolean = db.sql("SELECT count(*) FROM renda_fixa WHERE id = ? AND tipo = 'cofrinho'").param(id).query(Int::class.java).single() > 0

    fun conferir(v: LinhaValor) {
        db.sql("INSERT INTO renda_fixa_conferidos (aplicacao, data, centavos) VALUES (?, ?, ?) ON CONFLICT (aplicacao) DO UPDATE SET data = EXCLUDED.data, centavos = EXCLUDED.centavos")
            .params(v.aplicacao, v.data, v.centavos).update()
    }

    fun apagarTaxas(aplicacao: String) { db.sql("DELETE FROM taxas_dos_cofrinhos WHERE aplicacao = ?").param(aplicacao).update() }

    fun salvar(t: LinhaTaxa) {
        db.sql("""INSERT INTO taxas_dos_cofrinhos (aplicacao, desde, percentual, limite_centavos) VALUES (?, ?, ?, ?::bigint)
                  ON CONFLICT (aplicacao, desde) DO UPDATE SET percentual = EXCLUDED.percentual, limite_centavos = EXCLUDED.limite_centavos""")
            .params(listOf(t.aplicacao, t.desde, t.percentual, t.limiteCentavos)).update()
    }
}

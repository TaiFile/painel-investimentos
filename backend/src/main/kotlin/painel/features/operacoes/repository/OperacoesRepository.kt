package painel.features.operacoes.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.common.paraReais
import painel.features.operacoes.dto.Operacao
import painel.features.operacoes.dto.TipoOperacao
import painel.infrastructure.dia
import java.time.LocalDate

@Repository
class OperacoesRepository(private val db: JdbcClient) {
    fun listar(ticker: String? = null): List<Operacao> = db.sql(
        """SELECT id, data, ticker, tipo, quantidade, centavos, corretora FROM operacoes
           WHERE ticker = coalesce(:ticker::text, ticker) ORDER BY data DESC, id DESC""")
        .param("ticker", ticker)
        .query { r, _ -> Operacao(r.getInt("id"), r.dia("data"), r.getString("ticker"), TipoOperacao.de(r.getString("tipo")), r.getDouble("quantidade"), paraReais(r.getLong("centavos")), r.getString("corretora") == "veio") }
        .list()

    fun igual(data: LocalDate, ticker: String, tipo: TipoOperacao, quantidade: Double, centavos: Long): Int? = db.sql(
        "SELECT id FROM operacoes WHERE data = ? AND ticker = ? AND tipo = ? AND quantidade = ?::numeric AND centavos = ? LIMIT 1")
        .params(data, ticker, tipo.texto, quantidade, centavos).query(Int::class.java).optional().orElse(null)

    fun inserir(data: LocalDate, ticker: String, tipo: TipoOperacao, quantidade: Double, centavos: Long): Int = db.sql(
        "INSERT INTO operacoes (data, ticker, tipo, quantidade, centavos) VALUES (?, ?, ?, ?, ?) RETURNING id")
        .params(data, ticker, tipo.texto, quantidade, centavos).query(Int::class.java).single()

    fun excluir(id: Int): Boolean = db.sql("DELETE FROM operacoes WHERE id = ?").param(id).update() > 0
}

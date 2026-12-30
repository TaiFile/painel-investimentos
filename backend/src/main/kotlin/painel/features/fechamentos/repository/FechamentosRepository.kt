package painel.features.fechamentos.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import java.time.LocalDate

@Repository
class FechamentosRepository(private val db: JdbcClient) {
    /** As cotações do dia saem junto. */
    fun excluir(data: LocalDate) { db.sql("DELETE FROM fechamentos WHERE data = ?").param(data).update() }

    fun inserir(data: LocalDate, ibovespaPct: Double?, resumo: String?) {
        db.sql("INSERT INTO fechamentos (data, ibovespa_pct, resumo) VALUES (?, ?::float8, ?::jsonb)").params(listOf(data, ibovespaPct, resumo)).update()
    }

    fun inserirCotacao(data: LocalDate, ticker: String, centavos: Long, centavosAnterior: Long?) {
        db.sql("INSERT INTO cotacoes (data, ticker, centavos, centavos_anterior) VALUES (?, ?, ?, ?::bigint)")
            .params(listOf(data, ticker, centavos, centavosAnterior)).update()
    }
}

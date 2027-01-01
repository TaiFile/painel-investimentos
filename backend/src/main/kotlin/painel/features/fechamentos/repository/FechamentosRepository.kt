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

    fun ultimaData(): LocalDate? = db.sql("SELECT max(data) AS data FROM fechamentos").query { r, _ -> r.getObject("data", LocalDate::class.java) }.list().single()

    /** Mantém o resumo e o que não veio agora. */
    fun garantir(data: LocalDate, ibovespaPct: Double?) {
        db.sql("""INSERT INTO fechamentos (data, ibovespa_pct) VALUES (?, ?::float8)
                  ON CONFLICT (data) DO UPDATE SET ibovespa_pct = coalesce(EXCLUDED.ibovespa_pct, fechamentos.ibovespa_pct)""").params(listOf(data, ibovespaPct)).update()
    }

    fun gravarCotacao(data: LocalDate, ticker: String, centavos: Long, centavosAnterior: Long?) {
        db.sql("""INSERT INTO cotacoes (data, ticker, centavos, centavos_anterior) VALUES (?, ?, ?, ?::bigint)
                  ON CONFLICT (data, ticker) DO UPDATE SET centavos = EXCLUDED.centavos, centavos_anterior = coalesce(EXCLUDED.centavos_anterior, cotacoes.centavos_anterior)""")
            .params(listOf(data, ticker, centavos, centavosAnterior)).update()
    }

    fun inserirCotacao(data: LocalDate, ticker: String, centavos: Long, centavosAnterior: Long?) {
        db.sql("INSERT INTO cotacoes (data, ticker, centavos, centavos_anterior) VALUES (?, ?, ?, ?::bigint)")
            .params(listOf(data, ticker, centavos, centavosAnterior)).update()
    }
}

package painel.features.proventos.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.common.paraReais
import painel.features.proventos.dto.Provento
import painel.features.proventos.dto.TipoProvento
import painel.infrastructure.dia
import painel.infrastructure.existe
import java.time.LocalDate

@Repository
class ProventosRepository(private val db: JdbcClient) {
    fun listar(ticker: String? = null): List<Provento> = db.sql(
        "SELECT id, data, ticker, tipo, centavos FROM proventos WHERE ticker = coalesce(:ticker::text, ticker) ORDER BY data DESC, id DESC")
        .param("ticker", ticker)
        .query { r, _ -> Provento(r.getInt("id"), r.dia("data"), r.getString("ticker"), TipoProvento.de(r.getString("tipo")), paraReais(r.getLong("centavos"))) }
        .list()

    fun existe(data: LocalDate, ticker: String, tipo: TipoProvento, centavos: Long) =
        db.sql("SELECT 1 FROM proventos WHERE data = ? AND ticker = ? AND tipo = ? AND centavos = ?").params(data, ticker, tipo.texto, centavos).existe()

    fun inserir(data: LocalDate, ticker: String, tipo: TipoProvento, centavos: Long): Int =
        db.sql("INSERT INTO proventos (data, ticker, tipo, centavos) VALUES (?, ?, ?, ?) RETURNING id")
            .params(data, ticker, tipo.texto, centavos).query(Int::class.java).single()

    fun excluir(id: Int): Boolean = db.sql("DELETE FROM proventos WHERE id = ?").param(id).update() > 0
}

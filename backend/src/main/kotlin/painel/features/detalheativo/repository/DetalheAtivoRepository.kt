package painel.features.detalheativo.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.common.Classe
import painel.common.paraReais
import painel.features.ativos.dto.Ativo
import painel.features.detalheativo.dto.PrecoNoDia
import painel.infrastructure.dia

@Repository
class DetalheAtivoRepository(private val db: JdbcClient) {
    fun ativo(ticker: String): Ativo? = db.sql("SELECT nome, classe FROM ativos WHERE ticker = ?").param(ticker)
        .query { r, _ -> Ativo(ticker, r.getString("nome"), Classe.de(r.getString("classe"))) }.optional().orElse(null)

    fun precos(ticker: String): List<PrecoNoDia> = db.sql("SELECT data, centavos FROM cotacoes WHERE ticker = ? ORDER BY data").param(ticker)
        .query { r, _ -> PrecoNoDia(r.dia("data"), paraReais(r.getLong("centavos"))) }.list()
}

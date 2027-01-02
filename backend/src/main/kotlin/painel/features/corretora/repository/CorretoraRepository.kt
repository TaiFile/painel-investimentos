package painel.features.corretora.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.features.corretora.dto.PosicaoNaCorretora
import painel.features.corretora.service.NoPainel
import painel.features.corretora.service.NovaOperacaoDaCorretora
import painel.features.operacoes.dto.TipoOperacao
import painel.infrastructure.dia
import java.time.LocalDate

data class LinhaPosicao(val ticker: String, val quantidade: Double, val em: LocalDate)

@Repository
class CorretoraRepository(private val db: JdbcClient) {
    fun jaTratados(): Set<String> = db.sql("SELECT transacao FROM negocios_da_corretora").query { r, _ -> r.getString(1) }.list().toSet()
    fun marcarTratado(transacao: String) { db.sql("INSERT INTO negocios_da_corretora (transacao) VALUES (?) ON CONFLICT DO NOTHING").param(transacao).update() }

    /** As que ainda não foram reconhecidas em nenhum negócio. */
    fun operacoesLivres(): List<NoPainel> = db.sql("SELECT id, ticker, tipo, data, quantidade, centavos FROM operacoes WHERE corretora IS NULL ORDER BY data, id").query { r, _ ->
        NoPainel(r.getInt("id"), r.getString("ticker"), TipoOperacao.de(r.getString("tipo")), r.dia("data"), r.getDouble("quantidade"), r.getLong("centavos"))
    }.list()
    fun confere(id: Int) { db.sql("UPDATE operacoes SET corretora = 'confere' WHERE id = ?").param(id).update() }
    fun inserir(o: NovaOperacaoDaCorretora) {
        db.sql("INSERT INTO operacoes (data, ticker, tipo, quantidade, centavos, corretora) VALUES (?, ?, ?, ?::numeric, ?, 'veio')").params(o.data, o.ticker, o.tipo.texto, o.quantidade, o.centavos).update()
    }

    fun posicoes(): List<LinhaPosicao> = db.sql("SELECT * FROM posicoes_na_corretora ORDER BY ticker").query { r, _ -> LinhaPosicao(r.getString("ticker"), r.getDouble("quantidade"), r.dia("em")) }.list()
    fun trocarPosicoes(posicoes: List<PosicaoNaCorretora>) {
        db.sql("DELETE FROM posicoes_na_corretora").update()
        for (p in posicoes) db.sql("INSERT INTO posicoes_na_corretora (ticker, quantidade, em) VALUES (?, ?::numeric, ?)").params(p.ticker, p.quantidade, p.em).update()
    }
}

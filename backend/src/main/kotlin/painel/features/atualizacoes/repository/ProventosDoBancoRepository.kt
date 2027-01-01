package painel.features.atualizacoes.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.features.ativos.repository.AtivosRepository
import painel.features.atualizacoes.dto.RendimentoNoExtrato
import painel.features.proventos.repository.ProventosRepository
import painel.infrastructure.existe

@Repository
class ProventosDoBancoRepository(private val db: JdbcClient, private val proventos: ProventosRepository, private val ativos: AtivosRepository) {
    fun ativoExiste(ticker: String) = ativos.existe(ticker)
    fun jaTratado(transacao: String) = db.sql("SELECT 1 FROM proventos_do_banco WHERE transacao = ?").param(transacao).existe()

    /** O mesmo provento, vindo da B3 ou lançado à mão. As datas podem diferir em alguns dias. */
    fun lancadoAntes(r: RendimentoNoExtrato): Int? = db.sql(
        """SELECT id FROM proventos p WHERE ticker = :ticker AND tipo = :tipo AND centavos = :centavos AND data BETWEEN :data::date - 7 AND :data::date + 7
           AND NOT EXISTS (SELECT 1 FROM proventos_do_banco b WHERE b.provento_id = p.id) ORDER BY abs(data - :data::date) LIMIT 1""")
        .param("ticker", r.ticker).param("tipo", r.tipo.texto).param("centavos", r.centavos).param("data", r.data)
        .query { l, _ -> l.getInt("id") }.optional().orElse(null)

    fun inserir(r: RendimentoNoExtrato): Int = proventos.inserir(r.data, r.ticker, r.tipo, r.centavos)

    fun anotar(transacao: String, provento: Int) {
        db.sql("INSERT INTO proventos_do_banco (transacao, provento_id) VALUES (?, ?)").params(transacao, provento).update()
    }
}

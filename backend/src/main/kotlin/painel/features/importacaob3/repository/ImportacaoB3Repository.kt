package painel.features.importacaob3.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.features.importacaob3.dto.DeOperacao
import painel.features.importacaob3.dto.DeProvento
import painel.features.importacaob3.dto.Lancamento
import painel.infrastructure.existe

@Repository
class ImportacaoB3Repository(private val db: JdbcClient) {
    private val Lancamento.tabela get() = if (this is DeOperacao) "operacoes" else "proventos"

    fun jaImportado(l: Lancamento, chave: String) = db.sql("SELECT 1 FROM ${l.tabela} WHERE chave_b3 = ?").param(chave).existe()

    /** Encontra o mesmo lançamento, feito sem a B3 com até uma semana de diferença, e o liga a esta linha do extrato. Quem lança uma compra à mão pode arredondar o preço. */
    fun marcarManual(l: Lancamento, chave: String): Boolean {
        val (tipo, quantidade) = when (l) { is DeOperacao -> l.tipo.texto to l.quantidade; is DeProvento -> l.tipo.texto to null }
        return db.sql(
            """UPDATE ${l.tabela} SET chave_b3 = :chave WHERE id = (
                 SELECT id FROM ${l.tabela} WHERE chave_b3 IS NULL AND ticker = :ticker AND tipo = :tipo AND abs(centavos - :centavos) <= ${if (quantidade == null) "0" else ":centavos * 0.03"}
                 AND data BETWEEN :data::date - 7 AND :data::date ${if (quantidade == null) "+ 7" else ""} ${if (quantidade == null) "" else "AND quantidade = :quantidade::numeric"}
                 ORDER BY abs(centavos - :centavos), data LIMIT 1)""")
            .param("chave", chave).param("ticker", l.ticker).param("tipo", tipo).param("centavos", l.centavos).param("data", l.data)
            .let { if (quantidade == null) it else it.param("quantidade", quantidade) }
            .update() > 0
    }

    fun inserir(l: Lancamento, chave: String) {
        when (l) {
            is DeOperacao -> db.sql("INSERT INTO operacoes (data, ticker, tipo, quantidade, centavos, chave_b3) VALUES (?, ?, ?, ?, ?, ?)")
                .params(l.data, l.ticker, l.tipo.texto, l.quantidade, l.centavos, chave)
            is DeProvento -> db.sql("INSERT INTO proventos (data, ticker, tipo, centavos, chave_b3) VALUES (?, ?, ?, ?, ?)")
                .params(l.data, l.ticker, l.tipo.texto, l.centavos, chave)
        }.update()
    }
}

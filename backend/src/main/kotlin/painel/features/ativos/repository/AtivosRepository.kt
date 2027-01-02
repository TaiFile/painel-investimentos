package painel.features.ativos.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.common.Classe
import painel.features.ativos.dto.Ativo
import painel.infrastructure.existe

@Repository
class AtivosRepository(private val db: JdbcClient) {
    fun existe(ticker: String) = db.sql("SELECT 1 FROM ativos WHERE ticker = ?").param(ticker).existe()

    fun nenhumCadastrado() = !db.sql("SELECT 1 FROM ativos LIMIT 1").existe()

    fun inserir(ticker: String, nome: String, classe: Classe) {
        db.sql("INSERT INTO ativos (ticker, nome, classe) VALUES (?, ?, ?)").params(ticker, nome, classe.texto).update()
    }

    /** Só os que a pessoa ainda tem. Sem os que ela desligou, a não ser que [comDesligados]. */
    fun emCarteira(comDesligados: Boolean = false): List<Ativo> = db.sql(
        """SELECT a.ticker, a.nome, a.classe FROM ativos a JOIN operacoes o ON o.ticker = a.ticker
           WHERE ? OR a.ticker NOT IN (SELECT id FROM investimentos_desligados)
           GROUP BY a.ticker, a.nome, a.classe
           HAVING sum(CASE o.tipo WHEN 'compra' THEN o.quantidade ELSE -o.quantidade END) > 0 ORDER BY a.ticker""").param(comDesligados)
        .query { r, _ -> Ativo(r.getString("ticker"), r.getString("nome"), Classe.de(r.getString("classe"))) }.list()
}

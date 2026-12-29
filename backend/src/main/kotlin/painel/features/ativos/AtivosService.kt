package painel.features.ativos

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Service
import painel.common.Classe
import painel.common.ErroDePedido
import painel.infrastructure.existe
import java.text.Normalizer

data class Ativo(val ticker: String, val nome: String, val classe: Classe)

fun semAcento(s: String) = Normalizer.normalize(s, Normalizer.Form.NFD).replace(Regex("\\p{M}"), "")

fun classificar(nome: String): Classe {
    val n = semAcento(nome).uppercase()
    return when {
        Regex("""IMOBILIARIO|\bFII\b""").containsMatchIn(n) -> Classe.FUNDO_IMOBILIARIO
        // A B3 corta nomes longos, então "FUNDO DE INDICE" pode chegar como "FUNDO DE I".
        Regex("""\bETF\b|\bFUNDO\b|\bFDO\b""").containsMatchIn(n) -> Classe.ETF
        else -> Classe.ACAO
    }
}

@Service
class AtivosService(private val db: JdbcClient) {
    fun garantir(ticker: String, nome: String? = null, classe: Classe? = null) {
        if (db.sql("SELECT 1 FROM ativos WHERE ticker = ?").param(ticker).existe()) return
        if (nome == null) throw ErroDePedido("$ticker ainda não está cadastrado. Informe também o nome do ativo.")
        db.sql("INSERT INTO ativos (ticker, nome, classe) VALUES (?, ?, ?)")
            .params(ticker, nome, (classe ?: classificar(nome)).texto).update()
    }

    fun nenhumCadastrado() = !db.sql("SELECT 1 FROM ativos LIMIT 1").existe()

    /** Só os que a pessoa ainda tem. */
    fun emCarteira(): List<Ativo> = db.sql(
        """SELECT a.ticker, a.nome, a.classe FROM ativos a JOIN operacoes o ON o.ticker = a.ticker
           GROUP BY a.ticker, a.nome, a.classe
           HAVING sum(CASE o.tipo WHEN 'compra' THEN o.quantidade ELSE -o.quantidade END) > 0 ORDER BY a.ticker""")
        .query { r, _ -> Ativo(r.getString("ticker"), r.getString("nome"), Classe.de(r.getString("classe"))) }.list()
}

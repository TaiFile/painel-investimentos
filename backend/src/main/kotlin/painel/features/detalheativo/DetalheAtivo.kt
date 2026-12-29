package painel.features.detalheativo

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Service
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RestController
import painel.common.Classe
import painel.common.ErroDePedido
import painel.common.paraReais
import painel.features.operacoes.Operacao
import painel.features.operacoes.OperacoesRepository
import painel.features.proventos.Provento
import painel.features.proventos.ProventosRepository
import painel.infrastructure.dia
import java.time.LocalDate

data class PrecoNoDia(val data: LocalDate, val preco: Double)
data class DetalheAtivo(
    val ticker: String, val nome: String, val classe: Classe,
    val precos: List<PrecoNoDia>, val operacoes: List<Operacao>, val proventos: List<Provento>,
)

@Service
class DetalheAtivoService(private val db: JdbcClient, private val operacoes: OperacoesRepository, private val proventos: ProventosRepository) {
    /** Histórico de um ativo, mesmo que ele já tenha saído da carteira. */
    fun ver(codigo: String): DetalheAtivo {
        val ticker = codigo.trim().uppercase()
        return db.sql("SELECT nome, classe FROM ativos WHERE ticker = ?").param(ticker)
            .query { r, _ -> r.getString("nome") to Classe.de(r.getString("classe")) }.optional()
            .map { (nome, classe) -> DetalheAtivo(ticker, nome, classe, precos(ticker), operacoes.listar(ticker), proventos.listar(ticker)) }
            .orElseThrow { ErroDePedido("$ticker não está no painel.") }
    }

    private fun precos(ticker: String) = db.sql("SELECT data, centavos FROM cotacoes WHERE ticker = ? ORDER BY data").param(ticker)
        .query { r, _ -> PrecoNoDia(r.dia("data"), paraReais(r.getLong("centavos"))) }.list()
}

@RestController
class DetalheAtivoController(private val detalhe: DetalheAtivoService) {
    @GetMapping("/ativos/{ticker}")
    fun ver(@PathVariable ticker: String) = detalhe.ver(ticker)
}

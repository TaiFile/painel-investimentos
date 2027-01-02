package painel.features.atualizacoes.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.features.ativos.service.AtivosService
import painel.features.fechamentos.dto.NovaCotacao
import painel.features.fechamentos.service.FechamentosService
import painel.features.indices.dto.Ponto
import painel.features.indices.service.IndicesService
import java.time.LocalDate

@Service
class PrecosAutomaticos(private val ativos: AtivosService, private val indices: IndicesService, private val fechamentos: FechamentosService) {
    /**
     * Grava o preço de hoje e o dos pregões que faltam desde o último gravado, como os dias em que o computador ficou desligado.
     * Durante o pregão, o preço do dia é o mais recente e muda na próxima vez. false com a carteira vazia.
     */
    fun atualizar(): Boolean {
        // Os desligados também, para o histórico estar completo se a pessoa religar.
        val tickers = ativos.emCarteira(comDesligados = true).map { it.ticker }
        if (tickers.isEmpty()) return false
        // Preço de uma busca que falhou é de outro dia: não serve.
        val respostas = indices.pontos(tickers.map(indices::semAjuste) + indices.ibovespa, agora = true).map { it?.takeUnless { g -> g.antigo }?.dados }
        val precos = tickers.zip(respostas).mapNotNull { (t, p) -> p?.let { t to it } }.toMap()
        if (precos.isEmpty()) throw ErroDePedido("Não consegui buscar os preços.")
        for ((data, cotacoes) in cotacoesQueFaltam(precos, fechamentos.ultimaData())) {
            fechamentos.atualizarPrecos(data, cotacoes, respostas.last()?.variacaoEm(data))
        }
        val faltaram = tickers - precos.keys
        if (faltaram.isNotEmpty()) throw ErroDePedido("Não consegui buscar o preço de ${faltaram.joinToString()}.")
        return true
    }
}

/** Do último dia gravado em diante. Sem nada gravado, só o pregão mais recente. */
fun cotacoesQueFaltam(precos: Map<String, List<Ponto>>, ultimoGravado: LocalDate?): Map<LocalDate, List<NovaCotacao>> {
    val desde = ultimoGravado ?: precos.values.maxOf { it.last().data }
    return precos.flatMap { (ticker, pontos) ->
        pontos.zipWithNext().filter { (_, p) -> p.data >= desde }.map { (antes, p) -> p.data to NovaCotacao(ticker, p.nivel, antes.nivel) }
    }.groupBy({ it.first }, { it.second }).toSortedMap()
}

private fun List<Ponto>.variacaoEm(data: LocalDate): Double? {
    val i = indexOfLast { it.data == data }
    return if (i > 0) (this[i].nivel / this[i - 1].nivel - 1) * 100 else null
}

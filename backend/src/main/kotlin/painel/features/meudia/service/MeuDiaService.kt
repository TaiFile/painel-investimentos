package painel.features.meudia.service

import org.springframework.stereotype.Service
import painel.features.carteira.repository.CarteiraRepository
import painel.features.carteira.service.calcularSaldos
import painel.features.indices.service.IndicesService
import painel.features.meudia.dto.MeuDia

@Service
class MeuDiaService(private val carteira: CarteiraRepository, private val indices: IndicesService) {
    /** Usa os preços da internet, então não depende de alguém gravar o fechamento. */
    fun ver(): MeuDia {
        val quantidades = calcularSaldos(carteira.operacoes()).porTicker.mapValues { it.value.quantidade }.filterValues { it > 0 }
        val tickers = quantidades.keys.toList()
        val respostas = indices.pontos(tickers.map { indices.doAtivo(it) } + indices.ibovespa)
        val precos = tickers.zip(respostas).mapNotNull { (t, g) -> g?.let { t to it.dados } }.toMap()
        return montarMeuDia(quantidades, precos, respostas.last()?.dados)
    }
}

package painel.features.comparacao

import org.springframework.stereotype.Service
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import painel.common.paraReais
import painel.features.carteira.CarteiraRepository
import painel.features.carteira.montarPainel
import painel.features.indices.IndicesService
import painel.features.indices.Ponto
import painel.features.indices.nivelEm
import painel.features.operacoes.TipoOperacao
import java.time.LocalDate

/** Dinheiro que entrou (positivo) ou saiu (negativo) da carteira, em centavos. */
data class Movimento(val data: LocalDate, val centavos: Double)

/**
 * Quanto o mesmo dinheiro teria ganhado seguindo outro índice, entrando e saindo nos mesmos dias.
 * null quando o índice não tem dados desde o primeiro movimento.
 */
fun ganhoSeguindo(movimentos: List<Movimento>, serie: List<Ponto>, ate: LocalDate): Double? {
    val nivelFinal = serie.nivelEm(ate) ?: return null
    return movimentos.sumOf { m -> m.centavos * nivelFinal / (serie.nivelEm(minOf(m.data, ate)) ?: return null) - m.centavos }
}

/** Ganhos em reais, antes de impostos. A carteira soma valorização, lucro de vendas e rendimentos recebidos. */
data class Comparacao(val data: LocalDate, val desde: LocalDate, val carteira: Double, val cdi: Double?, val ibovespa: Double?)
data class RespostaComparacao(val comparacao: Comparacao?)

@Service
class ComparacaoService(private val carteira: CarteiraRepository, private val indices: IndicesService) {
    /** null enquanto faltar o preço de algum ativo: comparar só uma parte daria um número errado. */
    fun comparar(dataPedida: LocalDate?): Comparacao? {
        val dados = carteira.dados()
        val painel = montarPainel(dados, dataPedida)
        val data = painel.data ?: return null
        if (painel.posicoes.isEmpty() || painel.posicoes.any { it.valor == null }) return null

        // O mesmo recorte do painel: no dia mais recente, valem também os lançamentos posteriores a ele.
        val limite = if (data == painel.datas.last()) maxOf(data, dados.operacoes.last().data, dados.proventos.lastOrNull()?.data ?: data) else data
        val movimentos = dados.operacoes.filter { it.data <= limite }.map { Movimento(it.data, if (it.tipo == TipoOperacao.COMPRA) it.centavos.toDouble() else -it.centavos.toDouble()) } +
            dados.proventos.filter { it.data <= limite }.map { Movimento(it.data, -it.centavos.toDouble()) }
        val (cdi, ibovespa) = indices.pontos(listOf(indices.cdi, indices.ibovespa)).map { g -> g?.let { ganhoSeguindo(movimentos, it.dados, data) }?.let(::paraReais) }
        return Comparacao(data, movimentos.minOf { it.data }, painel.resultado + painel.lucroRealizado + painel.proventos, cdi, ibovespa)
    }
}

@RestController
class ComparacaoController(private val servico: ComparacaoService) {
    @GetMapping("/comparacao")
    fun comparar(@RequestParam data: LocalDate?) = RespostaComparacao(servico.comparar(data))
}

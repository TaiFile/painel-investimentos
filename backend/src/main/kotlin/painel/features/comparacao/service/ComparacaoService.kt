package painel.features.comparacao.service

import org.springframework.stereotype.Service
import painel.common.paraReais
import painel.features.carteira.repository.CarteiraRepository
import painel.features.carteira.service.montarPainel
import painel.features.comparacao.dto.Comparacao
import painel.features.indices.dto.Ponto
import painel.features.indices.service.IndicesService
import painel.features.indices.service.nivelEm
import painel.features.operacoes.dto.TipoOperacao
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

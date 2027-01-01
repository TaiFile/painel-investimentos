package painel.features.investimentos.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.features.carteira.repository.CarteiraRepository
import painel.features.carteira.service.montarPainel
import painel.features.investimentos.dto.EscolhaDeInvestimento
import painel.features.investimentos.dto.Grupo
import painel.features.investimentos.dto.Investimento
import painel.features.investimentos.repository.InvestimentosRepository
import painel.features.rendafixa.service.RendaFixaService
import painel.infrastructure.Escrita

@Service
class InvestimentosService(private val repositorio: InvestimentosRepository, private val carteira: CarteiraRepository, private val rendaFixa: RendaFixaService, private val escrita: Escrita) {
    /** Todos, inclusive os desligados. Um ativo já vendido também conta, pelo lucro e pelos rendimentos que deixou. */
    fun listar(): List<Investimento> {
        val desligados = repositorio.desligados()
        val dados = carteira.dados(comDesligados = true)
        val posicoes = montarPainel(dados).posicoes
        val vendidos = dados.ativos.filter { a -> posicoes.none { it.ticker == a.ticker } && dados.operacoes.any { it.ticker == a.ticker } }.sortedBy { it.ticker }
        return posicoes.map { Investimento(it.ticker, Grupo.BOLSA, it.ticker, it.nome, it.valor, it.ticker !in desligados) } +
            vendidos.map { Investimento(it.ticker, Grupo.BOLSA, it.ticker, "${it.nome}, já vendido", null, it.ticker !in desligados) } +
            rendaFixa.ver(comDesligadas = true).aplicacoes.map { Investimento(it.id, Grupo.RENDA_FIXA, it.nome, it.instituicao, it.valor, it.id !in desligados) }
    }

    fun escolher(e: EscolhaDeInvestimento) {
        if (listar().none { it.id == e.id }) throw ErroDePedido("id: Não encontrei esse investimento.")
        escrita.umaPorVez { if (e.ligado) repositorio.ligar(e.id) else repositorio.desligar(e.id) }
    }
}

package painel.features.corretora.service

import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.features.ativos.service.AtivosService
import painel.features.carteira.repository.CarteiraRepository
import painel.features.carteira.repository.LinhaOperacao
import painel.features.carteira.service.calcularSaldos
import painel.features.corretora.dto.Diferenca
import painel.features.corretora.repository.CorretoraRepository
import painel.features.operacoes.dto.TipoOperacao
import painel.infrastructure.DadosDoBanco
import painel.infrastructure.Escrita
import java.time.Clock
import java.time.LocalDate
import kotlin.math.abs

@Service
class CorretoraService(private val repositorio: CorretoraRepository, private val carteira: CarteiraRepository, private val ativos: AtivosService, private val escrita: Escrita, private val relogio: Clock) {
    private val log = LoggerFactory.getLogger(javaClass)
    private val hoje get() = LocalDate.now(relogio)

    /** Lança as compras e vendas que faltam. Repetir não duplica, nem o que veio da B3 ou foi lançado à mão. Devolve quantas entraram. */
    fun gravar(dados: DadosDoBanco): Int = escrita.umaPorVez {
        val leitura = lerCorretora(dados, hoje)
        val tratados = repositorio.jaTratados()
        var novas = 0
        // Compras antes das vendas do mesmo dia, como em toda conta de saldo.
        for (c in casarNegocios(leitura.negocios.filter { it.transacao !in tratados }, repositorio.operacoesLivres()).sortedWith(compareBy({ it.nova?.data }, { it.nova?.tipo }))) {
            c.iguais.forEach(repositorio::confere)
            val nova = c.nova
            if (nova != null) {
                // Uma venda do que foi comprado antes do período que a corretora informa não cabe no saldo. Fica o aviso de diferença.
                if (!cabeNoSaldo(nova)) { log.info("Uma venda informada pela corretora ficou de fora: falta a compra."); continue }
                val posicao = leitura.posicoes.first { it.ticker == nova.ticker }
                ativos.garantir(nova.ticker, posicao.nome, posicao.classe)
                repositorio.inserir(nova)
                novas++
            }
            c.transacoes.forEach(repositorio::marcarTratado)
        }
        repositorio.trocarPosicoes(leitura.posicoes)
        novas
    }

    private fun cabeNoSaldo(o: NovaOperacaoDaCorretora): Boolean {
        if (o.tipo == TipoOperacao.COMPRA) return true
        val todas = carteira.operacoes(comDesligados = true) + LinhaOperacao(o.data, o.ticker, o.tipo, o.quantidade, o.centavos)
        return try { calcularSaldos(todas.sortedWith(compareBy({ it.data }, { it.tipo }))); true } catch (e: ErroDePedido) { false }
    }

    /** O que não bate com a corretora. Uma compra recente pode demorar um ou dois dias para ela informar. */
    fun diferencas(): List<Diferenca> {
        val operacoes = carteira.operacoes(comDesligados = true)
        return repositorio.posicoes().mapNotNull { p ->
            val doAtivo = operacoes.filter { it.ticker == p.ticker }
            fun tinha(data: LocalDate) = calcularSaldos(doAtivo.filter { it.data <= data }).porTicker[p.ticker]?.quantidade ?: 0.0
            // A data da B3 é a da liquidação: basta bater em algum dia, do informado até hoje.
            val bate = generateSequence(p.em) { it.plusDays(1) }.takeWhile { it <= hoje }.any { abs(tinha(it) - p.quantidade) < 1e-6 }
            if (bate) null else Diferenca(p.ticker, tinha(hoje), p.quantidade, p.em)
        }
    }
}

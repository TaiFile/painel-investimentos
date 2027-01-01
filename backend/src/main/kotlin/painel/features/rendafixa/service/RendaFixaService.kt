package painel.features.rendafixa.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.common.paraCentavos
import painel.features.indices.dto.Ponto
import painel.features.indices.service.IndicesService
import painel.features.rendafixa.dto.RendaFixa
import painel.features.rendafixa.dto.TipoAplicacao
import painel.features.rendafixa.dto.ValorConferido
import painel.features.rendafixa.repository.LinhaAplicacao
import painel.features.rendafixa.repository.LinhaLancamento
import painel.features.rendafixa.repository.LinhaValor
import painel.features.rendafixa.repository.RendaFixaRepository
import painel.infrastructure.Banco
import painel.infrastructure.DadosDoBanco
import painel.infrastructure.Escrita
import java.time.Clock
import java.time.LocalDate

/** O que está gravado sobre cada aplicação ligada, para quem faz outras contas com ela. */
class HistoricoRendaFixa(val aplicacoes: List<LinhaAplicacao>, val valores: List<LinhaValor>, val lancamentos: List<LinhaLancamento>, val conferidos: List<LinhaValor>)

@Service
class RendaFixaService(private val repositorio: RendaFixaRepository, private val indices: IndicesService, private val tesouro: TesouroDireto, private val banco: Banco, private val escrita: Escrita, private val relogio: Clock) {
    private val hoje get() = LocalDate.now(relogio)

    fun ver(comDesligadas: Boolean = false): RendaFixa {
        val aplicacoes = repositorio.ativas(comDesligadas)
        val cdi = if (aplicacoes.any { it.tipo == TipoAplicacao.COFRINHO }) indices.pontos(indices.cdi)?.dados.orEmpty() else emptyList()
        return montarRendaFixa(banco.ligado, aplicacoes, repositorio.valores(), repositorio.lancamentos(), repositorio.conferidos(), cdi, hoje, precosDosTitulos(aplicacoes))
    }

    /** Sempre de todos os títulos, até dos desligados: a lista muda pouco, e o arquivo é grande para baixar de novo. */
    fun precosDoTesouro(): Precos? = tesouro.precos(repositorio.ativas(comDesligadas = true))

    private fun precosDosTitulos(aplicacoes: List<LinhaAplicacao>): Map<String, List<Ponto>> {
        if (aplicacoes.none { noTesouro(it) != null }) return emptyMap()
        val precos = precosDoTesouro() ?: return emptyMap()
        return aplicacoes.mapNotNull { a -> precos.de(a)?.let { a.id to it } }.toMap()
    }

    /** Deixa os preços do Tesouro prontos. false sem nenhum título. */
    fun atualizarTesouro(): Boolean {
        if (repositorio.ativas(comDesligadas = true).none { noTesouro(it) != null }) return false
        if (precosDoTesouro()?.antigo != false) throw ErroDePedido("Não consegui buscar os preços no Tesouro Nacional.")
        return true
    }

    fun historico() = HistoricoRendaFixa(repositorio.ativas(), repositorio.valores(), repositorio.lancamentos(), repositorio.conferidos())

    /** Aplicação que não veio mais, como um título vencido, sai da tela. O histórico fica no banco de dados. */
    fun gravar(dados: DadosDoBanco) {
        val leitura = lerRendaFixa(dados, hoje)
        escrita.umaPorVez {
            repositorio.desativarTodas()
            leitura.aplicacoes.forEach(repositorio::salvar)
            leitura.valores.forEach(repositorio::salvar)
            leitura.lancamentos.forEach(repositorio::salvar)
        }
    }

    fun conferir(v: ValorConferido) = escrita.umaPorVez {
        if (!repositorio.conferir(v.aplicacao, hoje, paraCentavos(v.valor), v.percentualCdi)) throw ErroDePedido("aplicacao: Só o valor de um cofrinho pode ser corrigido.")
    }
}

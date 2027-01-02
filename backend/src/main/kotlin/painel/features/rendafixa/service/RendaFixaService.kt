package painel.features.rendafixa.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.common.paraCentavos
import painel.common.paraReais
import painel.features.indices.dto.Ponto
import painel.features.indices.service.IndicesService
import painel.features.rendafixa.dto.RendaFixa
import painel.features.rendafixa.dto.TipoAplicacao
import painel.features.rendafixa.dto.CorrecaoDoCofrinho
import painel.features.rendafixa.repository.LinhaAplicacao
import painel.features.rendafixa.repository.LinhaLancamento
import painel.features.rendafixa.repository.LinhaTaxa
import painel.features.rendafixa.repository.LinhaValor
import painel.features.rendafixa.repository.RendaFixaRepository
import painel.infrastructure.Banco
import painel.infrastructure.DadosDoBanco
import painel.infrastructure.Escrita
import java.time.Clock
import java.time.LocalDate

/** O que está gravado sobre cada aplicação ligada, para quem faz outras contas com ela. */
class HistoricoRendaFixa(val aplicacoes: List<LinhaAplicacao>, val valores: List<LinhaValor>, val lancamentos: List<LinhaLancamento>, val conferidos: List<LinhaValor>, val taxas: List<LinhaTaxa>) {
    /** O preço da unidade em cada leitura do banco, para quem não tem preço publicado, como um CDB. */
    fun precosLidos(a: LinhaAplicacao) = valores.filter { it.aplicacao == a.id && it.quantidade != null }.map { Ponto(it.data, paraReais(it.centavos) / it.quantidade!!) }
    fun cofrinho(a: LinhaAplicacao, cdi: List<Ponto>, hoje: LocalDate) =
        cofrinho(lancamentos.filter { it.aplicacao == a.id }, conferidos.find { it.aplicacao == a.id }, cdi, taxas.filter { it.aplicacao == a.id }, hoje)
}

@Service
class RendaFixaService(private val repositorio: RendaFixaRepository, private val indices: IndicesService, private val tesouro: TesouroDireto, private val banco: Banco, private val escrita: Escrita, private val relogio: Clock) {
    private val hoje get() = LocalDate.now(relogio)

    fun ver(comDesligadas: Boolean = false): RendaFixa {
        val aplicacoes = repositorio.ativas(comDesligadas)
        val cdi = if (aplicacoes.any { it.tipo == TipoAplicacao.COFRINHO }) indices.pontos(indices.cdi)?.dados.orEmpty() else emptyList()
        return montarRendaFixa(banco.ligado, aplicacoes, repositorio.valores(), repositorio.lancamentos(), repositorio.conferidos(), cdi, hoje, precosDosTitulos(aplicacoes), repositorio.taxas())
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

    fun historico() = HistoricoRendaFixa(repositorio.ativas(), repositorio.valores(), repositorio.lancamentos(), repositorio.conferidos(), repositorio.taxas())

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

    fun corrigir(c: CorrecaoDoCofrinho) = escrita.umaPorVez {
        if (!repositorio.ehCofrinho(c.aplicacao)) throw ErroDePedido("aplicacao: Só um cofrinho pode ser corrigido.")
        if (c.percentualCdi == null && (c.limite != null || c.desde != null)) throw ErroDePedido("percentualCdi: Informe quanto do CDI o cofrinho rende.")
        if (c.valor == null && c.percentualCdi == null) throw ErroDePedido("Informe a taxa ou quanto tem hoje.")
        if (c.desde != null && (c.desde <= DESDE_SEMPRE || c.desde > hoje.plusYears(1))) throw ErroDePedido("desde: Use uma data até um ano à frente.")
        if (c.valor != null) repositorio.conferir(LinhaValor(c.aplicacao, hoje, paraCentavos(c.valor), null))
        if (c.percentualCdi != null) {
            if (c.desde == null) repositorio.apagarTaxas(c.aplicacao)
            repositorio.salvar(LinhaTaxa(c.aplicacao, c.desde ?: DESDE_SEMPRE, c.percentualCdi, c.limite?.let(::paraCentavos)))
        }
    }
}

package painel.features.gastos.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.common.paraCentavos
import painel.features.gastos.dto.Categoria
import painel.features.gastos.dto.EscolhaDeCategoria
import painel.features.gastos.dto.Gastos
import painel.features.gastos.dto.NovoLimite
import painel.features.gastos.repository.GastosRepository
import painel.infrastructure.Banco
import painel.infrastructure.DadosDoBanco
import painel.infrastructure.Escrita
import java.time.Clock
import java.time.LocalDate
import java.time.YearMonth

@Service
class GastosService(private val repositorio: GastosRepository, private val banco: Banco, private val escrita: Escrita, private val relogio: Clock) {
    private val hoje get() = LocalDate.now(relogio)

    fun ver(mes: YearMonth?): Gastos {
        val contas = repositorio.contas()
        val escolhidas = repositorio.escolhidas().mapNotNull { (l, c) -> Categoria.de(c)?.let { l to it } }.toMap()
        val limites = repositorio.limites().mapNotNull { (c, v) -> Categoria.de(c)?.let { it to v } }.toMap()
        // Um mês a mais, para comparar o primeiro com o anterior.
        val linhas = repositorio.lancamentos(YearMonth.from(hoje).minusMonths(MESES).atDay(1))
        return montarGastos(banco.ligado, contas, classificar(linhas, contas, escolhidas), limites, mes, hoje)
    }

    /** [desde]: o começo do período que o banco devolveu. */
    fun gravar(dados: DadosDoBanco, desde: LocalDate) {
        val lidas = lerLancamentos(dados)
        escrita.umaPorVez {
            repositorio.desativarContas()
            for ((conta, linhas) in lidas) {
                repositorio.salvar(conta)
                repositorio.trocar(conta.id, desde, linhas)
            }
        }
    }

    fun escolher(e: EscolhaDeCategoria) = escrita.umaPorVez {
        val descricao = repositorio.descricaoDe(e.lancamento) ?: throw ErroDePedido("lancamento: Não encontrei esse lançamento.")
        repositorio.escolher(lugar(descricao), categoria(e.categoria).texto)
    }

    fun limitar(l: NovoLimite) = escrita.umaPorVez { repositorio.limitar(categoria(l.categoria).texto, l.valor?.let(::paraCentavos)) }

    private fun categoria(texto: String) = Categoria.de(texto) ?: throw ErroDePedido("categoria: Escolha uma das categorias da lista.")
}

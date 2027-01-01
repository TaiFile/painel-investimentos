package painel.features.fechamentos.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.common.paraCentavos
import painel.features.ativos.service.AtivosService
import painel.features.fechamentos.dto.NovaCotacao
import painel.features.fechamentos.dto.NovoFechamento
import painel.features.fechamentos.repository.FechamentosRepository
import painel.infrastructure.Escrita
import tools.jackson.databind.json.JsonMapper
import java.time.LocalDate

@Service
class FechamentosService(
    private val repositorio: FechamentosRepository,
    private val ativos: AtivosService,
    private val escrita: Escrita,
    private val json: JsonMapper,
) {
    /** Grava o relatório de um dia. Repetir a data substitui o que havia nela. */
    fun registrar(f: NovoFechamento) = escrita.umaPorVez {
        if (f.cotacoes.distinctBy { it.ticker }.size != f.cotacoes.size) throw ErroDePedido("Há um ativo repetido nas cotações.")
        repositorio.excluir(f.data)
        repositorio.inserir(f.data, f.ibovespaPct, f.resumo?.let(json::writeValueAsString))
        for (c in f.cotacoes) {
            ativos.garantir(c.ticker)
            repositorio.inserirCotacao(f.data, c.ticker, paraCentavos(c.preco), c.precoAnterior?.let(::paraCentavos))
        }
    }

    fun ultimaData() = repositorio.ultimaData()

    /** Atualiza só os preços: o resumo escrito pelo Claude continua. */
    fun atualizarPrecos(data: LocalDate, cotacoes: List<NovaCotacao>, ibovespaPct: Double?) = escrita.umaPorVez {
        repositorio.garantir(data, ibovespaPct)
        for (c in cotacoes) repositorio.gravarCotacao(data, c.ticker, paraCentavos(c.preco), c.precoAnterior?.let(::paraCentavos))
    }
}

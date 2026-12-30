package painel.features.proventos.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.common.paraCentavos
import painel.features.ativos.service.AtivosService
import painel.features.proventos.dto.NovoProvento
import painel.features.proventos.repository.ProventosRepository
import painel.infrastructure.Escrita

@Service
class ProventosService(private val repositorio: ProventosRepository, private val ativos: AtivosService, private val escrita: Escrita) {
    fun listar() = repositorio.listar()

    fun registrar(p: NovoProvento): Int = escrita.umaPorVez {
        val centavos = paraCentavos(p.valor)
        if (repositorio.existe(p.data, p.ticker, p.tipo, centavos)) throw ErroDePedido("Este provento já está registrado.")
        ativos.garantir(p.ticker)
        repositorio.inserir(p.data, p.ticker, p.tipo, centavos)
    }

    fun excluir(id: Int) {
        if (!repositorio.excluir(id)) throw ErroDePedido("Não existe o provento nº $id.")
    }
}

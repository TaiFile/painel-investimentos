package painel.features.operacoes.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.common.paraCentavos
import painel.features.ativos.service.AtivosService
import painel.features.carteira.service.CarteiraService
import painel.features.operacoes.dto.NovaOperacao
import painel.features.operacoes.repository.OperacoesRepository
import painel.infrastructure.Escrita

@Service
class OperacoesService(
    private val repositorio: OperacoesRepository,
    private val ativos: AtivosService,
    private val carteira: CarteiraService,
    private val escrita: Escrita,
) {
    fun listar() = repositorio.listar()

    fun registrar(op: NovaOperacao): Int = escrita.umaPorVez {
        val centavos = paraCentavos(op.quantidade * op.precoUnitario)
        val igual = repositorio.igual(op.data, op.ticker, op.tipo, op.quantidade, centavos)
        if (igual != null && !op.permitirRepetida) {
            throw ErroDePedido("Já existe um lançamento igual a este (nº $igual). Se foram duas operações, confirme a repetição.")
        }
        ativos.garantir(op.ticker, op.nome, op.classe)
        repositorio.inserir(op.data, op.ticker, op.tipo, op.quantidade, centavos).also { carteira.conferirSaldos() }
    }

    fun excluir(id: Int) = escrita.umaPorVez {
        if (!repositorio.excluir(id)) throw ErroDePedido("Não existe a operação nº $id.")
        carteira.conferirSaldos()
    }
}

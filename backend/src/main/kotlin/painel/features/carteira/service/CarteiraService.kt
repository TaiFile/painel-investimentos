package painel.features.carteira.service

import org.springframework.stereotype.Service
import painel.features.carteira.repository.CarteiraRepository
import java.time.LocalDate

@Service
class CarteiraService(private val repositorio: CarteiraRepository) {
    fun ver(data: LocalDate? = null) = montarPainel(repositorio.dados(), data)

    /** Lança ErroDePedido se alguma venda passar do que havia na carteira. */
    fun conferirSaldos() { calcularSaldos(repositorio.operacoes(comDesligados = true)) }
}

package painel.features.carteira

import org.springframework.stereotype.Service
import java.time.LocalDate

@Service
class CarteiraService(private val repositorio: CarteiraRepository) {
    fun ver(data: LocalDate? = null) = montarPainel(repositorio.dados(), data)

    /** Lança ErroDePedido se alguma venda passar do que havia na carteira. */
    fun conferirSaldos() { calcularSaldos(repositorio.operacoes()) }
}

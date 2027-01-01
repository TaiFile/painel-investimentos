package painel.features.atualizacoes.dto

import painel.features.proventos.dto.TipoProvento
import java.time.LocalDate

data class RendimentoNoExtrato(val transacao: String, val data: LocalDate, val ticker: String, val tipo: TipoProvento, val centavos: Long)

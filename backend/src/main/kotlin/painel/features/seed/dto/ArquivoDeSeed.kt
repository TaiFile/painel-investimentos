package painel.features.seed.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.Size
import painel.common.Classe
import painel.common.EmMaiusculas
import painel.common.Ticker
import painel.features.fechamentos.dto.NovoFechamento
import painel.features.operacoes.dto.NovaOperacao
import painel.features.proventos.dto.NovoProvento
import tools.jackson.databind.annotation.JsonDeserialize

data class AtivoDaSeed(
    @field:Ticker @param:JsonDeserialize(using = EmMaiusculas::class) val ticker: String,
    @field:Size(min = 2, max = 120) val nome: String,
    val classe: Classe,
)
/** Usa as mesmas classes da API: uma seed inválida é recusada como qualquer pedido. */
data class ArquivoDeSeed(
    val ativos: List<@Valid AtivoDaSeed>,
    val operacoes: List<@Valid NovaOperacao>,
    val proventos: List<@Valid NovoProvento> = emptyList(),
    val fechamentos: List<@Valid NovoFechamento> = emptyList(),
)

package painel.features.ativos.dto

import painel.common.Classe

data class Ativo(val ticker: String, val nome: String, val classe: Classe)

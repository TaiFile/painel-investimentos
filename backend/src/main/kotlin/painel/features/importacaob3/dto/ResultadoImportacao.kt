package painel.features.importacaob3.dto

data class ResultadoImportacao(val novas: Int, val jaExistiam: Int, val ignoradas: List<String>)

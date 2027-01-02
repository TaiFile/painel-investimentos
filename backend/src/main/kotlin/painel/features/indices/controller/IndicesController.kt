package painel.features.indices.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import painel.common.ErroDePedido
import painel.features.indices.service.IndicesService
import painel.features.indices.service.Periodo

@RestController
class IndicesController(private val indices: IndicesService) {
    @GetMapping("/indices")
    fun listar(@RequestParam(defaultValue = "1a") periodo: String) =
        indices.listar(Periodo.de(periodo) ?: throw ErroDePedido("periodo: Use ${Periodo.entries.joinToString { it.codigo }}."))

    @GetMapping("/taxas")
    fun taxas() = indices.taxas()
}

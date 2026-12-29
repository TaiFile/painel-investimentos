package painel.features.fechamentos

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController

@RestController
class FechamentosController(private val fechamentos: FechamentosService) {
    @PostMapping("/fechamentos")
    @ResponseStatus(HttpStatus.CREATED)
    fun registrar(@Valid @RequestBody f: NovoFechamento) = fechamentos.registrar(f).let { mapOf("data" to f.data) }
}

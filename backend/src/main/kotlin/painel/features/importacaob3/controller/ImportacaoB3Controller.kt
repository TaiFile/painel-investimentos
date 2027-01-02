package painel.features.importacaob3.controller

import org.dhatim.fastexcel.reader.CellType
import org.dhatim.fastexcel.reader.ReadableWorkbook
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RestController
import painel.common.ErroDePedido
import painel.features.importacaob3.service.ImportacaoB3Service

/** Cada linha da primeira planilha, com texto ou número em cada célula. */
fun lerPlanilha(arquivo: ByteArray): List<List<Any?>> = try {
    ReadableWorkbook(arquivo.inputStream()).use { livro ->
        livro.firstSheet.read().map { linha ->
            List(linha.cellCount) { i ->
                linha.getCell(i)?.let { if (it.type == CellType.NUMBER) it.asNumber().toDouble() else it.text }
            }
        }
    }
} catch (e: Exception) {
    throw ErroDePedido("Não consegui abrir o arquivo. Baixe o extrato da B3 em Excel (.xlsx).")
}

/** Recebe o .xlsx puro no corpo do pedido. O arquivo não é guardado. */
@RestController
class ImportacaoB3Controller(private val importacao: ImportacaoB3Service) {
    @PostMapping("/importacao-b3")
    fun importar(@RequestBody arquivo: ByteArray) = importacao.importar(lerPlanilha(arquivo))
}

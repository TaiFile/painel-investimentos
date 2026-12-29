package painel.common

import java.math.BigDecimal

/** O banco guarda centavos inteiros, para não acumular erro de arredondamento. */
fun paraCentavos(reais: Double): Long = Math.round(reais * 100)
fun paraReais(centavos: Double): Double = centavos / 100
fun paraReais(centavos: Long): Double = paraReais(centavos.toDouble())

/** 10.0 vira "10" e 0.5 continua "0.5". A chave que evita repetir linhas da B3 depende deste formato. */
fun Double.semZeros(): String = BigDecimal(toString()).stripTrailingZeros().toPlainString()

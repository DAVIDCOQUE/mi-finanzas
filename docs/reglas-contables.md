# Reglas contables

Los cálculos están en `balances.ts`, `credit-cards.ts`, `budgets.ts` y `reports.ts`, y las validaciones en `rules.ts`, todos en `core/utils`.

## Representación

- **Importes:** enteros en la unidad mínima de la moneda (COP: centavos; USDT: millonésimas).
- **Fechas de movimientos:** `YYYY-MM-DD` local. **Marcas de tiempo:** ISO 8601 en UTC.
- `amount` siempre es positivo; el tipo de movimiento determina el signo.

## Saldos

El saldo actual no se guarda. Para cada cuenta:

`saldo = saldo inicial + ingresos − gastos − transferencias enviadas + transferencias recibidas`

En una tarjeta el saldo negativo es deuda: `deuda = −saldo` y `cupo disponible = cupo total + saldo`.

| Operación | Cuenta de dinero | Deuda de tarjeta | Resultado del mes |
|---|---|---|---|
| Ingreso | + | – | Ingreso |
| Gasto con cuenta | − | – | Gasto |
| Gasto con tarjeta | – | + | Gasto |
| Transferencia propia | − origen / + destino | – | Ninguno |
| Pago de tarjeta | − | − | Ninguno |

El pago de tarjeta es una transferencia hacia una cuenta `credit`, por lo que la compra se cuenta una sola vez.

## Totales

- **Disponible:** cuentas bancarias, billeteras digitales y efectivo.
- **Libre tras pagar tarjetas:** disponible menos deuda de tarjetas.
- Ahorros e inversión se muestran aparte.
- Nunca se suman monedas distintas. Una transferencia entre ellas guarda ambos importes (`amount` y `toAmount`).

## Tarjetas de crédito

- `cupo disponible = cupo total + saldo`: baja con la deuda y sube con un saldo a favor.
- Las fechas de corte y pago son la próxima ocurrencia de su día. En meses cortos se usa el último.
- El pago se destaca si hay deuda y faltan 5 días o menos.
- La app no conoce el extracto del banco: no distingue la deuda facturada de la del periodo en curso,
  ni calcula intereses o cuotas. Los intereses se registran como gasto.

## Presupuestos

- Son mensuales y por categoría de gasto, con un máximo de uno por categoría y mes.
- Cuentan los gastos en la moneda principal, incluidas las compras con tarjeta.
- No cuentan transferencias, pagos de tarjeta ni gastos en otras monedas.
- Alertas al 70 %, 90 % y 100 %. El porcentaje se redondea hacia abajo.
- Eliminar un presupuesto no afecta a los movimientos.

## Estadísticas

- Usan la moneda principal; la pantalla avisa si hay movimientos en otras.
- El mes en curso se compara con el anterior hasta el mismo día, no con el mes completo.
- La semana va de lunes a domingo.
- Al filtrar por una cuenta se incluyen las transferencias que recibe, sin sumarlas como ingreso.

## Gastos fijos

- Se repiten cada mes y no mueven dinero hasta marcarlos como pagados.
- «Ya pagué» registra un gasto con fecha de hoy, el importe habitual y su cuenta. Ese movimiento guarda el
  gasto fijo y el mes que paga: eliminarlo deja el mes otra vez como pendiente.
- El mes en que se crea no se reclama si su día de pago ya había pasado.
- Los atrasados del mes anterior siguen visibles hasta pagarlos.
- Una cuenta o categoría con gastos fijos no se puede eliminar.

## Datos creados con IA

- El saldo o la deuda que se indica es el actual, con los movimientos del mismo bloque ya incluidos.
  Se consigue ajustando el saldo inicial, sin crear movimientos ficticios.
- Todo se guarda en una sola operación, o no se guarda nada.

## Metas

- El avance se registra a mano; no se calcula a partir de cuentas ni movimientos.
- Cada indicador se mide en porcentaje, dinero (moneda principal) o cantidad.
- El avance de la meta es el promedio de sus indicadores, cada uno limitado al 100 %.
- El avance se cambia a mano desde la tarjeta: de 1 en 1 en cantidades, de 5 en 5 en porcentajes y con el
  importe que se escriba en dinero. No baja de cero ni crea movimientos.
- Alcanzar el objetivo no cierra la meta: el estado lo decide el usuario.

## Validaciones

- El importe debe ser mayor que cero y la fecha, real y no futura.
- La categoría debe corresponder al tipo de movimiento (ingreso o gasto).
- Una transferencia exige dos cuentas distintas. Con la misma moneda, ambos importes coinciden.
- Una tarjeta no recibe ingresos: su pago se registra como transferencia.
- Una cuenta con movimientos no se elimina ni cambia de moneda; se puede desactivar.
- Una tarjeta no se convierte en otro tipo de cuenta, ni al revés.
- Una tarjeta exige cupo mayor que cero y días de corte y pago entre 1 y 31.
- Una categoría con movimientos no se elimina; se puede desactivar.
- Las cuentas inactivas no cuentan en los totales, pero conservan su historial.

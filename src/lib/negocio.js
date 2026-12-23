// Reglas puras de dominio compartidas entre sesiones, facturas e ingresos

/**
 * Calcula el estado de pago de una sesión según el total y el abono acumulado.
 * @param {number|string} total
 * @param {number|string} abono
 * @returns {'pagado'|'reserva'|'abonado'|'pendiente'}
 */
export function calcularEstadoPagoSesion(total, abono) {
  const totalNum = Number(total || 0);
  const abonoNum = Number(abono || 0);
  if (totalNum > 0 && abonoNum >= totalNum) return 'pagado';
  if (totalNum === 0 && abonoNum > 0) return 'reserva';
  if (abonoNum > 0) return 'abonado';
  return 'pendiente';
}

/**
 * Calcula el estado de una factura según el total y el abono acumulado.
 * @param {number|string} total
 * @param {number|string} abono
 * @returns {'pagada'|'abonada'|'pendiente'}
 */
export function calcularEstadoFactura(total, abono) {
  const totalNum = Number(total || 0);
  const abonoNum = Number(abono || 0);
  if (totalNum > 0 && abonoNum >= totalNum) return 'pagada';
  if (abonoNum > 0) return 'abonada';
  return 'pendiente';
}

/**
 * Calcula el saldo pendiente de pago sin permitir negativos.
 * @param {number|string} total
 * @param {number|string} abono
 * @returns {number}
 */
export function calcularSaldoPendiente(total, abono) {
  const totalNum = Number(total || 0);
  const abonoNum = Number(abono || 0);
  return Math.max(0, totalNum - abonoNum);
}

/**
 * Verifica si un nuevo abono supera el saldo pendiente (con tolerancia de 0.01 por decimales).
 * @param {number|string} monto
 * @param {number|string} total
 * @param {number|string} abonoActual
 * @returns {{ excede: boolean, saldoPendiente: number }}
 */
export function validarAbonoContraSaldo(monto, total, abonoActual) {
  const totalNum = Number(total || 0);
  const saldoPendiente = calcularSaldoPendiente(totalNum, abonoActual);
  if (totalNum <= 0) {
    return { excede: false, saldoPendiente };
  }
  return {
    excede: Number(monto || 0) > saldoPendiente + 0.01,
    saldoPendiente,
  };
}

/**
 * Normaliza un par de fechas YYYY-MM-DD, descartando formatos inválidos y ordenando desde <= hasta.
 * @param {string} desde
 * @param {string} hasta
 * @returns {{ desde: string, hasta: string }}
 */
export function normalizarRangoFechas(desde, hasta) {
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  let fDesde = (desde || '').trim();
  let fHasta = (hasta || '').trim();

  if (fDesde && !dateRegex.test(fDesde)) fDesde = '';
  if (fHasta && !dateRegex.test(fHasta)) fHasta = '';
  if (fDesde && fHasta && fDesde > fHasta) {
    const tmp = fDesde;
    fDesde = fHasta;
    fHasta = tmp;
  }
  return { desde: fDesde, hasta: fHasta };
}

/**
 * Calcula totales de ingresos, egresos y utilidad neta a partir de movimientos.
 * @param {Array<{ tipo?: string, monto?: number|string }>} movimientos
 * @returns {{ ingMes: number, egrMes: number, utilidadMes: number }}
 */
export function calcularResumenIngresos(movimientos) {
  let ingMes = 0;
  let egrMes = 0;
  for (const r of movimientos || []) {
    if (r.tipo === 'ingreso') ingMes += Number(r.monto || 0);
    else if (r.tipo === 'egreso') egrMes += Number(r.monto || 0);
  }
  return {
    ingMes,
    egrMes,
    utilidadMes: ingMes - egrMes,
  };
}

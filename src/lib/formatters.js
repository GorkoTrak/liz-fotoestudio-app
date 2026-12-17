// Funciones de formato equivalentes a las de config.php

export function formatoPeso(v) {
  const num = Number(v || 0);
  return '$' + Math.round(num).toLocaleString('es-CO');
}

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function formatoFecha(f) {
  if (!f) return '—';
  const str = typeof f === 'string' ? f.slice(0, 10) : new Date(f).toISOString().slice(0, 10);
  const [anio, mes, dia] = str.split('-').map(Number);
  if (!anio || !mes || !dia) return '—';
  return `${String(dia).padStart(2, '0')} ${MESES[mes - 1]} ${anio}`;
}

export function formatoHora(h) {
  if (!h) return '—';
  const partes = String(h).split(':');
  if (partes.length < 2) return h;
  let horas = parseInt(partes[0], 10);
  const minutos = partes[1];
  const ampm = horas >= 12 ? 'PM' : 'AM';
  horas = horas % 12 || 12;
  return `${horas}:${minutos} ${ampm}`;
}

export function formatoRangoHora(horaInicio, horaFin) {
  if (!horaInicio) return '—';
  const ini = formatoHora(horaInicio);
  if (!horaFin) return ini;
  return `${ini} – ${formatoHora(horaFin)}`;
}

export function sumarMinutosHora(horaStr, minutos) {
  if (!horaStr) return '';
  const partes = String(horaStr).split(':');
  const h = parseInt(partes[0] || '0', 10);
  const m = parseInt(partes[1] || '0', 10);
  const totalMin = (h * 60 + m + Number(minutos || 60)) % (24 * 60);
  const nh = Math.floor(totalMin / 60);
  const nm = totalMin % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}:00`;
}

export function hoyColombia() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function ahoraColombiaParts() {
  const [anio, mes, dia] = hoyColombia().split('-').map(Number);
  return { anio, mes, dia };
}

export async function generarNumeroFactura(sql, anio) {
  const prefijo = `FAC-${anio}-`;
  const rows = await sql`
    SELECT numero_factura
    FROM facturas
    WHERE numero_factura LIKE ${prefijo + '%'}
  `;
  let maxNum = 0;
  for (const r of rows) {
    const sufijo = String(r.numero_factura || '').replace(prefijo, '');
    const n = parseInt(sufijo, 10);
    if (!Number.isNaN(n) && n > maxNum) maxNum = n;
  }
  return `${prefijo}${String(maxNum + 1).padStart(4, '0')}`;
}

export function labelEstadoEntrega(e) {
  switch (e) {
    case 'sesion_realizada':
      return 'Sesión realizada';
    case 'editada':
    case 'en_edicion':
      return 'Editada';
    case 'entregada':
    case 'entregado':
      return 'Entregada';
    case 'impresion':
      return 'Impresión';
    case 'pendiente':
    default:
      return 'Pendiente';
  }
}


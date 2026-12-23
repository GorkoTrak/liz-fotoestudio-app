import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSql = vi.fn();
const mockGetCurrentUser = vi.fn();

vi.mock('@/lib/db', () => ({
  getDB: () => mockSql,
}));

vi.mock('@/lib/auth', () => ({
  getCurrentUser: (...args) => mockGetCurrentUser(...args),
}));

import { POST } from '@/app/api/sesiones/route';

function makePost(body) {
  return new Request('https://app.lizdyfotoestudio.com/api/sesiones', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('API /api/sesiones (Integración)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('valida campos obligatorios y que hora_fin sea posterior a hora_sesion', async () => {
    // Arrange
    mockGetCurrentUser.mockResolvedValue({ id: 1, rol: 'admin' });

    // Act — falta fecha/hora
    const resFaltante = await POST(makePost({ accion: 'guardar', cliente_id: 1 }));
    expect(resFaltante.status).toBe(400);

    // Act — hora_fin <= hora_sesion (límite exacto igual)
    const resHora = await POST(
      makePost({
        accion: 'guardar',
        cliente_id: 1,
        fecha_sesion: '2026-12-30',
        hora_sesion: '14:00',
        hora_fin: '14:00',
      })
    );
    expect(resHora.status).toBe(400);
  });

  it('rechaza guardar sesión si detecta solapamiento con otra sesión existente', async () => {
    // Arrange
    mockGetCurrentUser.mockResolvedValue({ id: 1, rol: 'admin' });
    mockSql.mockResolvedValueOnce([
      { id: 9, hora_sesion: '14:00:00', hora_fin_calc: '15:00:00', nombre: 'María', apellido: 'López' },
    ]);

    // Act
    const res = await POST(
      makePost({
        accion: 'guardar',
        cliente_id: 2,
        fecha_sesion: '2026-12-30',
        hora_sesion: '14:30',
        duracion_min: 60,
      })
    );
    const data = await res.json();

    // Assert
    expect(res.status).toBe(400);
    expect(data.error).toContain('María López');
  });

  it('crea sesión nueva con paquete + adicional, factura automática e ingreso inicial', async () => {
    // Arrange
    mockGetCurrentUser.mockResolvedValue({ id: 1, rol: 'admin' });
    mockSql
      .mockResolvedValueOnce([]) // chkHorario (sin cruce)
      .mockResolvedValueOnce([{ precio: 200000 }]) // paquete principal
      .mockResolvedValueOnce([{ precio: 30000 }]) // adicional (2 x 30000 = 60000 -> total 260000)
      .mockResolvedValueOnce([{ id: 41 }]) // INSERT sesiones RETURNING id
      .mockResolvedValueOnce([]) // INSERT sesion_productos
      .mockResolvedValueOnce([{ numero_factura: 'FAC-2026-0009' }]) // generarNumeroFactura
      .mockResolvedValueOnce([{ id: 77 }]) // INSERT facturas RETURNING id
      .mockResolvedValueOnce([]); // INSERT ingresos

    // Act
    const res = await POST(
      makePost({
        accion: 'guardar',
        cliente_id: 5,
        fecha_sesion: '2026-12-30',
        hora_sesion: '10:00',
        duracion_min: 60,
        producto_principal_id: 3,
        adicionales: [{ producto_id: 8, cantidad: 2 }],
        abono: 260000,
        metodo_pago: 'nequi',
      })
    );
    const data = await res.json();

    // Assert
    expect(res.status).toBe(200);
    expect(data.ok).toBe(true);
    // Verifica que INSERT sesiones recibió total=260000, abono=260000, estado_pago='pagado'
    expect(mockSql.mock.calls[3]).toContain(260000);
    expect(mockSql.mock.calls[3]).toContain('pagado');
    // Verifica que INSERT facturas recibió FAC-2026-0010 y estado 'pagada'
    expect(mockSql.mock.calls[6]).toContain('FAC-2026-0010');
    expect(mockSql.mock.calls[6]).toContain('pagada');
  });

  it('retorna 409 en hora extra cuando hay cruce sin confirmar y 200 al confirmar', async () => {
    // Arrange — sin confirmar cruce -> 409
    mockGetCurrentUser.mockResolvedValue({ id: 1, rol: 'admin' });
    mockSql
      .mockResolvedValueOnce([
        { id: 12, fecha_sesion: '2026-12-30', hora_sesion: '10:00:00', hora_fin: '11:00:00', total: 200000, abono: 200000 },
      ])
      .mockResolvedValueOnce([
        { id: 13, hora_sesion: '11:30:00', hora_fin_calc: '12:30:00', nombre: 'Carlos', apellido: 'Díaz' },
      ]);

    // Act
    const res409 = await POST(
      makePost({
        accion: 'registrar_hora_extra',
        sesion_id: 12,
        minutos_extra: 60,
        precio_hora_extra: 80000,
        confirmar_cruce: false,
      })
    );
    const data409 = await res409.json();

    // Assert
    expect(res409.status).toBe(409);
    expect(data409.cruce).toBe(true);

    // Arrange — con confirmar_cruce: true -> 200 y recalcula total a 280000 ('abonado')
    mockSql
      .mockResolvedValueOnce([
        { id: 12, fecha_sesion: '2026-12-30', hora_sesion: '10:00:00', hora_fin: '11:00:00', total: 200000, abono: 200000 },
      ])
      .mockResolvedValueOnce([{ id: 13 }]) // chkCol (confirmado)
      .mockResolvedValueOnce([{ id: 99 }]) // producto Hora Extra de Sesión
      .mockResolvedValueOnce([]) // INSERT sesion_productos
      .mockResolvedValueOnce([]) // UPDATE sesiones
      .mockResolvedValueOnce([]); // UPDATE facturas

    // Act
    const res200 = await POST(
      makePost({
        accion: 'registrar_hora_extra',
        sesion_id: 12,
        minutos_extra: 60,
        precio_hora_extra: 80000,
        confirmar_cruce: true,
      })
    );

    // Assert
    expect(res200.status).toBe(200);
    expect(mockSql.mock.calls[6].slice(1)).toEqual(['12:00:00', 280000, 'abonado', 12]);
    expect(mockSql.mock.calls[7].slice(1)).toEqual([280000, 'abonada', 12]);
  });

  it('impide registrar un abono que supere el saldo pendiente de la sesión', async () => {
    // Arrange
    mockGetCurrentUser.mockResolvedValue({ id: 1, rol: 'admin' });
    mockSql
      .mockResolvedValueOnce([
        { cliente_id: 5, total: 200000, abono: 150000, fecha_sesion: '2026-12-20', factura_id: 10 },
      ])
      .mockResolvedValueOnce([{ t: 1, sum_abono: 150000 }]);

    // Act — intenta abonar 60000 cuando el saldo es 50000
    const res = await POST(
      makePost({
        accion: 'registrar_abono_sesion',
        sesion_id: 41,
        monto: 60000,
        metodo_pago: 'efectivo',
      })
    );
    const data = await res.json();

    // Assert
    expect(res.status).toBe(400);
    expect(data.error).toContain('supera el saldo pendiente');
    expect(mockSql).toHaveBeenCalledTimes(2); // no insertó ningún ingreso ni actualizó saldos
  });
});

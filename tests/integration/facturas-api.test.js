import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSql = vi.fn();
const mockGetCurrentUser = vi.fn();

vi.mock('@/lib/db', () => ({
  getDB: () => mockSql,
}));

vi.mock('@/lib/auth', () => ({
  getCurrentUser: (...args) => mockGetCurrentUser(...args),
}));

import { GET, POST, DELETE } from '@/app/api/facturas/route';

describe('API /api/facturas (Integración)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('retorna 401 si no hay sesión', async () => {
    // Arrange
    mockGetCurrentUser.mockResolvedValueOnce(null);

    // Act
    const res = await GET(new Request('https://app.lizdyfotoestudio.com/api/facturas'));

    // Assert
    expect(res.status).toBe(401);
  });

  it('retorna 404 al consultar detalle de factura inexistente y 200 con pagos/adicionales cuando existe', async () => {
    // Arrange — 404
    mockGetCurrentUser.mockResolvedValue({ id: 1, rol: 'admin' });
    mockSql.mockResolvedValueOnce([]);

    // Act
    const res404 = await GET(new Request('https://app.lizdyfotoestudio.com/api/facturas?id=999'));
    expect(res404.status).toBe(404);

    // Arrange — 200 con sesion_id vinculado
    mockSql
      .mockResolvedValueOnce([{ id: 10, sesion_id: 25, numero_factura: 'FAC-2026-0010', total: 300000 }])
      .mockResolvedValueOnce([{ id: 1, monto: 100000, metodo_pago: 'nequi' }])
      .mockResolvedValueOnce([{ cantidad: 2, precio: 25000, nombre: 'Foto impresa' }]);

    // Act
    const res200 = await GET(new Request('https://app.lizdyfotoestudio.com/api/facturas?id=10'));
    const data = await res200.json();

    // Assert
    expect(res200.status).toBe(200);
    expect(data.factura.numero_factura).toBe('FAC-2026-0010');
    expect(data.pagos).toHaveLength(1);
    expect(data.adicionales).toHaveLength(1);
  });

  it('valida cliente y total > 0 en guardar, y crea factura + ingreso cuando abono > 0', async () => {
    // Arrange
    mockGetCurrentUser.mockResolvedValue({ id: 1, rol: 'admin' });

    // Act — validación límite total = 0
    const badRes = await POST(
      new Request('https://app.lizdyfotoestudio.com/api/facturas', {
        method: 'POST',
        body: JSON.stringify({ accion: 'guardar', cliente_id: 4, total: 0 }),
      })
    );
    expect(badRes.status).toBe(400);

    // Arrange — creación con abono inicial
    mockSql
      .mockResolvedValueOnce([{ numero_factura: 'FAC-2026-0005' }]) // generarNumeroFactura
      .mockResolvedValueOnce([{ id: 88 }]) // INSERT facturas RETURNING id
      .mockResolvedValueOnce([]); // INSERT ingresos

    // Act
    const okRes = await POST(
      new Request('https://app.lizdyfotoestudio.com/api/facturas', {
        method: 'POST',
        body: JSON.stringify({
          accion: 'guardar',
          cliente_id: 4,
          sesion_id: 12,
          total: 250000,
          abono: 100000,
          metodo_pago: 'transferencia',
          estado: 'abonada',
        }),
      })
    );
    const data = await okRes.json();

    // Assert
    expect(okRes.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.mensaje).toContain('FAC-2026-0006');
    expect(mockSql).toHaveBeenCalledTimes(3); // consulta consecutivo + insert factura + insert ingreso
  });

  it('registra abono en factura, marca pagada/pagado al completar total y sincroniza sesión + ingresos', async () => {
    // Arrange
    mockGetCurrentUser.mockResolvedValue({ id: 1, rol: 'admin' });
    mockSql
      .mockResolvedValueOnce([
        { id: 15, sesion_id: 30, cliente_id: 4, numero_factura: 'FAC-2026-0015', total: 200000, abono: 50000 },
      ]) // SELECT factura
      .mockResolvedValueOnce([]) // UPDATE facturas
      .mockResolvedValueOnce([{ total: 200000 }]) // SELECT sesion
      .mockResolvedValueOnce([]) // UPDATE sesiones
      .mockResolvedValueOnce([]); // INSERT ingresos

    // Act
    const res = await POST(
      new Request('https://app.lizdyfotoestudio.com/api/facturas', {
        method: 'POST',
        body: JSON.stringify({
          accion: 'registrar_pago',
          id: 15,
          monto: 150000,
          metodo_pago: 'nequi',
        }),
      })
    );
    const data = await res.json();

    // Assert
    expect(res.status).toBe(200);
    expect(data.ok).toBe(true);
    // Verifica que UPDATE facturas recibió nuevoAbono=200000 y estado='pagada'
    expect(mockSql.mock.calls[1].slice(1)).toEqual([200000, 'pagada', 'nequi', 15]);
    // Verifica que UPDATE sesiones recibió nuevoAbono=200000 y estado='pagado'
    expect(mockSql.mock.calls[3].slice(1)).toEqual([200000, 'pagado', 'nequi', 30]);
    // Verifica registro de ingreso por 150000
    expect(mockSql.mock.calls[4]).toContain(150000);
  });

  it('elimina factura, borra ingresos vinculados y reinicia sesión a pendiente', async () => {
    // Arrange
    mockGetCurrentUser.mockResolvedValue({ id: 1, rol: 'admin' });
    mockSql
      .mockResolvedValueOnce([{ sesion_id: 30 }]) // SELECT sesion_id
      .mockResolvedValueOnce([]) // DELETE ingresos by factura_id
      .mockResolvedValueOnce([]) // DELETE ingresos by sesion_id
      .mockResolvedValueOnce([]) // UPDATE sesiones
      .mockResolvedValueOnce([]); // DELETE facturas

    // Act
    const res = await DELETE(
      new Request('https://app.lizdyfotoestudio.com/api/facturas?id=15', { method: 'DELETE' })
    );
    const data = await res.json();

    // Assert
    expect(res.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(mockSql).toHaveBeenCalledTimes(5);
  });
});

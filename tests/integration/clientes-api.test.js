import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSql = vi.fn();
const mockObtenerUsuarioActual = vi.fn();

vi.mock('@/lib/db', () => ({
  sql: (...args) => mockSql(...args),
}));

vi.mock('@/lib/auth', () => ({
  obtenerUsuarioActual: (...args) => mockObtenerUsuarioActual(...args),
}));

import { GET, POST, DELETE } from '@/app/api/clientes/route';

describe('API /api/clientes (Integración)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rechaza peticiones sin autenticación con 401', async () => {
    // Arrange
    mockObtenerUsuarioActual.mockResolvedValue(null);

    // Act
    const getRes = await GET(new Request('https://app.lizdyfotoestudio.com/api/clientes'));
    const postRes = await POST(
      new Request('https://app.lizdyfotoestudio.com/api/clientes', {
        method: 'POST',
        body: JSON.stringify({ nombre: 'Laura' }),
      })
    );
    const delRes = await DELETE(
      new Request('https://app.lizdyfotoestudio.com/api/clientes?id=1', { method: 'DELETE' })
    );

    // Assert
    expect(getRes.status).toBe(401);
    expect(postRes.status).toBe(401);
    expect(delRes.status).toBe(401);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('lista clientes paginados y soporta búsqueda por texto q', async () => {
    // Arrange
    mockObtenerUsuarioActual.mockResolvedValue({ id: 1, rol: 'admin' });
    mockSql
      .mockResolvedValueOnce([{ total: 12 }])
      .mockResolvedValueOnce([{ id: 1, nombre: 'Camila', apellido: 'Gómez' }]);

    // Act
    const res = await GET(new Request('https://app.lizdyfotoestudio.com/api/clientes?p=2&q=Camila'));
    const data = await res.json();

    // Assert
    expect(res.status).toBe(200);
    expect(data.totalRegistros).toBe(12);
    expect(data.pagina).toBe(2);
    expect(data.totalPaginas).toBe(2);
    expect(data.clientes).toHaveLength(1);
    expect(mockSql).toHaveBeenCalledTimes(2);
    expect(mockSql.mock.calls[0][1]).toBe('%Camila%');
  });

  it('retorna el historial de sesiones de un cliente cuando recibe ?historial=ID', async () => {
    // Arrange
    mockObtenerUsuarioActual.mockResolvedValue({ id: 1, rol: 'usuario' });
    mockSql.mockResolvedValueOnce([{ id: 9, fecha_sesion: '2026-12-20', estado_pago: 'pagado' }]);

    // Act
    const res = await GET(new Request('https://app.lizdyfotoestudio.com/api/clientes?historial=9'));
    const data = await res.json();

    // Assert
    expect(res.status).toBe(200);
    expect(data.sesiones).toHaveLength(1);
    expect(mockSql.mock.calls[0][1]).toBe(9);
  });

  it('valida nombre obligatorio en POST y diferencia entre crear (id=0) y actualizar (id>0)', async () => {
    // Arrange
    mockObtenerUsuarioActual.mockResolvedValue({ id: 1, rol: 'admin' });

    // Act — nombre vacío
    const badRes = await POST(
      new Request('https://app.lizdyfotoestudio.com/api/clientes', {
        method: 'POST',
        body: JSON.stringify({ nombre: '   ' }),
      })
    );

    // Assert
    expect(badRes.status).toBe(400);

    // Arrange & Act — crear cliente nuevo
    mockSql.mockResolvedValueOnce([{ id: 55, nombre: 'Sofía', apellido: 'Ruiz' }]);
    const createRes = await POST(
      new Request('https://app.lizdyfotoestudio.com/api/clientes', {
        method: 'POST',
        body: JSON.stringify({ nombre: 'Sofía', apellido: 'Ruiz', telefono: '3001234567' }),
      })
    );
    const createData = await createRes.json();

    // Assert
    expect(createRes.status).toBe(200);
    expect(createData.ok).toBe(true);
    expect(createData.cliente.id).toBe(55);

    // Arrange & Act — actualizar cliente existente
    mockSql.mockResolvedValueOnce([]);
    const updateRes = await POST(
      new Request('https://app.lizdyfotoestudio.com/api/clientes', {
        method: 'POST',
        body: JSON.stringify({ id: 55, nombre: 'Sofía', apellido: 'Ruiz Pérez' }),
      })
    );
    const updateData = await updateRes.json();

    // Assert
    expect(updateRes.status).toBe(200);
    expect(updateData.mensaje).toContain('actualizado');
  });

  it('valida ID en DELETE y retorna 500 ante error inesperado de BD', async () => {
    // Arrange
    mockObtenerUsuarioActual.mockResolvedValue({ id: 1, rol: 'admin' });

    // Act — ID inválido
    const badRes = await DELETE(
      new Request('https://app.lizdyfotoestudio.com/api/clientes?id=0', { method: 'DELETE' })
    );
    expect(badRes.status).toBe(400);

    // Act — eliminación válida
    mockSql.mockResolvedValueOnce([]);
    const okRes = await DELETE(
      new Request('https://app.lizdyfotoestudio.com/api/clientes?id=55', { method: 'DELETE' })
    );
    expect(okRes.status).toBe(200);

    // Act — fallo en Neon
    mockSql.mockRejectedValueOnce(new Error('DB connection lost'));
    const errRes = await DELETE(
      new Request('https://app.lizdyfotoestudio.com/api/clientes?id=55', { method: 'DELETE' })
    );
    expect(errRes.status).toBe(500);
  });
});

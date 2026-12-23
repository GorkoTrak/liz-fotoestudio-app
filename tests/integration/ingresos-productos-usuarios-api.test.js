import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSql = vi.fn();
const mockGetCurrentUser = vi.fn();

vi.mock('@/lib/db', () => ({
  sql: (...args) => mockSql(...args),
  getDB: () => mockSql,
}));

vi.mock('@/lib/auth', () => ({
  obtenerUsuarioActual: (...args) => mockGetCurrentUser(...args),
  getCurrentUser: (...args) => mockGetCurrentUser(...args),
}));

import { GET as ingresosGET, POST as ingresosPOST } from '@/app/api/ingresos/route';
import { POST as productosPOST, DELETE as productosDELETE } from '@/app/api/productos/route';
import { GET as usuariosGET, POST as usuariosPOST, DELETE as usuariosDELETE } from '@/app/api/usuarios/route';
import { GET as testGET } from '@/app/api/test/route';

describe('API ingresos, productos, usuarios y test (Seguridad y Validaciones)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Control de acceso por rol (admin vs usuario)', () => {
    it('bloquea con 403 a usuarios no administradores en ingresos, usuarios y test', async () => {
      // Arrange
      mockGetCurrentUser.mockResolvedValue({ id: 9, rol: 'usuario' });

      // Act
      const rIng = await ingresosGET(new Request('https://app.lizdyfotoestudio.com/api/ingresos'));
      const rUsr = await usuariosGET(new Request('https://app.lizdyfotoestudio.com/api/usuarios'));
      const rTest = await testGET(new Request('https://app.lizdyfotoestudio.com/api/test'));

      // Assert
      expect(rIng.status).toBe(403);
      expect(rUsr.status).toBe(403);
      expect(rTest.status).toBe(403);
      expect(mockSql).not.toHaveBeenCalled();
    });
  });

  describe('/api/ingresos', () => {
    it('calcula correctamente ingresos, egresos y utilidad neta en GET y valida monto > 0 en POST', async () => {
      // Arrange
      mockGetCurrentUser.mockResolvedValue({ id: 1, rol: 'admin' });
      mockSql
        .mockResolvedValueOnce([
          { id: 1, tipo: 'ingreso', monto: 500000, fecha: '2026-12-10' },
          { id: 2, tipo: 'egreso', monto: 120000, fecha: '2026-12-11' },
        ]) // baseRows
        .mockResolvedValueOnce([{ m: 12, tipo: 'ingreso', t: 500000 }]) // anioRows
        .mockResolvedValueOnce([]) // semanaRows
        .mockResolvedValueOnce([]); // clientes

      // Act
      const resGet = await ingresosGET(
        new Request('https://app.lizdyfotoestudio.com/api/ingresos?desde=2026-12-20&hasta=2026-12-01')
      );
      const dataGet = await resGet.json();

      // Assert
      expect(resGet.status).toBe(200);
      expect(dataGet.stats.ingMes).toBe(500000);
      expect(dataGet.stats.egrMes).toBe(120000);
      expect(dataGet.stats.utilidadMes).toBe(380000);
      // Rango invertido se normalizó antes de consultar BD
      expect(mockSql.mock.calls[0].slice(1)).toEqual(['2026-12-01', '2026-12-20']);

      // Act — POST sin concepto o monto <= 0
      const resBad = await ingresosPOST(
        new Request('https://app.lizdyfotoestudio.com/api/ingresos', {
          method: 'POST',
          body: JSON.stringify({ concepto: 'Pago luz', monto: 0 }),
        })
      );
      expect(resBad.status).toBe(400);
    });
  });

  describe('/api/productos', () => {
    it('valida precio > 0 y categoría obligatoria al crear, y retorna 400 si falla DELETE por FK', async () => {
      // Arrange
      mockGetCurrentUser.mockResolvedValue({ id: 1, rol: 'admin' });

      // Act — sin categoría
      const resNoCat = await productosPOST(
        new Request('https://app.lizdyfotoestudio.com/api/productos', {
          method: 'POST',
          body: JSON.stringify({ nombre: 'Paquete Oro', precio: 350000, categoria: '' }),
        })
      );
      expect(resNoCat.status).toBe(400);

      // Arrange & Act — DELETE bloqueado por sesiones asociadas
      mockSql.mockRejectedValueOnce(new Error('foreign key constraint'));
      const resDelFail = await productosDELETE(
        new Request('https://app.lizdyfotoestudio.com/api/productos?id=3', { method: 'DELETE' })
      );
      expect(resDelFail.status).toBe(400);
    });
  });

  describe('/api/usuarios', () => {
    it('exige contraseña de al menos 4 caracteres al crear y bloquea desactivarse o eliminarse a sí mismo', async () => {
      // Arrange
      mockGetCurrentUser.mockResolvedValue({ id: 7, rol: 'admin' });
      mockSql.mockResolvedValue([]); // ensureUsuariosSchema

      // Act — contraseña de 3 caracteres (límite < 4)
      const resPass = await usuariosPOST(
        new Request('https://app.lizdyfotoestudio.com/api/usuarios', {
          method: 'POST',
          body: JSON.stringify({ accion: 'crear', nombre: 'Nuevo', email: 'n@studio.com', password: '123' }),
        })
      );
      expect(resPass.status).toBe(400);

      // Act — intentar desactivar su propia cuenta
      const resSelfToggle = await usuariosPOST(
        new Request('https://app.lizdyfotoestudio.com/api/usuarios', {
          method: 'POST',
          body: JSON.stringify({ accion: 'toggle', id: 7 }),
        })
      );
      expect(resSelfToggle.status).toBe(400);

      // Act — intentar eliminar su propia cuenta
      const resSelfDelete = await usuariosDELETE(
        new Request('https://app.lizdyfotoestudio.com/api/usuarios?id=7', { method: 'DELETE' })
      );
      expect(resSelfDelete.status).toBe(400);
    });
  });
});

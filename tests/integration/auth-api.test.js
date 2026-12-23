import { describe, it, expect, vi, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';

const mockSql = vi.fn();
const mockObtenerUsuarioActual = vi.fn();

vi.mock('@/lib/db', () => ({
  sql: (...args) => mockSql(...args),
}));

vi.mock('@/lib/auth', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    obtenerUsuarioActual: (...args) => mockObtenerUsuarioActual(...args),
  };
});

import { POST as loginPOST } from '@/app/api/auth/login/route';
import { POST as logoutPOST } from '@/app/api/auth/logout/route';
import { GET as meGET } from '@/app/api/auth/me/route';
import { COOKIE_NAME } from '@/lib/auth';

function makeLoginRequest(body) {
  return new Request('https://app.lizdyfotoestudio.com/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('API /api/auth/* (Integración)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AUTH_SECRET = 'test-secret-login';
  });

  describe('POST /api/auth/login', () => {
    it('retorna 400 si faltan email o password', async () => {
      // Arrange & Act
      const res = await loginPOST(makeLoginRequest({ email: '   ', password: '' }));
      const data = await res.json();

      // Assert
      expect(res.status).toBe(400);
      expect(data.ok).toBe(false);
      expect(mockSql).not.toHaveBeenCalled();
    });

    it('retorna 401 si el correo no existe en la BD', async () => {
      // Arrange
      mockSql.mockResolvedValueOnce([]);

      // Act
      const res = await loginPOST(makeLoginRequest({ email: 'noexiste@studio.com', password: '1234' }));
      const data = await res.json();

      // Assert
      expect(res.status).toBe(401);
      expect(data.ok).toBe(false);
    });

    it('retorna 403 si la cuenta está desactivada (activo = 0)', async () => {
      // Arrange
      mockSql.mockResolvedValueOnce([
        { id: 1, nombre: 'Inactivo', email: 'a@studio.com', password: 'hash', rol: 'usuario', activo: 0 },
      ]);

      // Act
      const res = await loginPOST(makeLoginRequest({ email: 'a@studio.com', password: '1234' }));

      // Assert
      expect(res.status).toBe(403);
    });

    it('retorna 401 si la contraseña no coincide con el hash almacenado', async () => {
      // Arrange
      const hash = await bcrypt.hash('claveCorrecta', 4);
      mockSql.mockResolvedValueOnce([
        { id: 1, nombre: 'Lizdy', email: 'liz@studio.com', password: hash, rol: 'admin', activo: 1 },
      ]);

      // Act
      const res = await loginPOST(makeLoginRequest({ email: 'liz@studio.com', password: 'incorrecta' }));

      // Assert
      expect(res.status).toBe(401);
    });

    it('autentica con éxito (incluyendo hash legacy $2y$), devuelve token y asigna cookie HttpOnly', async () => {
      // Arrange
      const hash = (await bcrypt.hash('miClave123', 4)).replace(/^\$2[ab]\$/, '$2y$');
      mockSql.mockResolvedValueOnce([
        {
          id: 7,
          nombre: 'Lizdy Pineda',
          email: 'liz@studio.com',
          password: hash,
          rol: 'admin',
          foto_perfil: null,
          activo: 1,
        },
      ]);

      // Act
      const res = await loginPOST(makeLoginRequest({ email: 'liz@studio.com', password: 'miClave123' }));
      const data = await res.json();
      const setCookie = res.headers.get('set-cookie') || '';

      // Assert
      expect(res.status).toBe(200);
      expect(data.ok).toBe(true);
      expect(data.usuario).toMatchObject({ id: 7, email: 'liz@studio.com', rol: 'admin' });
      expect(data.usuario).not.toHaveProperty('password');
      expect(typeof data.token).toBe('string');
      expect(setCookie).toContain(`${COOKIE_NAME}=`);
      expect(setCookie.toLowerCase()).toContain('httponly');
    });
  });

  describe('GET /api/auth/me', () => {
    it('retorna 401 cuando no hay sesión válida', async () => {
      // Arrange
      mockObtenerUsuarioActual.mockResolvedValueOnce(null);

      // Act
      const res = await meGET(new Request('https://app.lizdyfotoestudio.com/api/auth/me'));

      // Assert
      expect(res.status).toBe(401);
    });

    it('retorna datos actualizados de Neon y usa fallback de sesión si falla la BD', async () => {
      // Arrange — caso éxito con BD
      const sesion = { id: 7, nombre: 'Liz', email: 'liz@studio.com', rol: 'admin' };
      mockObtenerUsuarioActual.mockResolvedValueOnce(sesion);
      mockSql.mockResolvedValueOnce([{ ...sesion, foto_perfil: 'avatar.jpg' }]);

      // Act
      const resOk = await meGET(new Request('https://app.lizdyfotoestudio.com/api/auth/me'));
      const dataOk = await resOk.json();

      // Assert
      expect(resOk.status).toBe(200);
      expect(dataOk).toEqual({ autenticado: true, usuario: { ...sesion, foto_perfil: 'avatar.jpg' } });

      // Arrange — caso fallback si la consulta a BD falla
      mockObtenerUsuarioActual.mockResolvedValueOnce(sesion);
      mockSql.mockRejectedValueOnce(new Error('timeout Neon'));

      // Act
      const resFallback = await meGET(new Request('https://app.lizdyfotoestudio.com/api/auth/me'));
      const dataFallback = await resFallback.json();

      // Assert
      expect(resFallback.status).toBe(200);
      expect(dataFallback).toEqual({ autenticado: true, usuario: sesion });
    });
  });

  describe('POST /api/auth/logout', () => {
    it('elimina la cookie de sesión y responde ok', async () => {
      // Act
      const res = await logoutPOST();
      const data = await res.json();
      const setCookie = res.headers.get('set-cookie') || '';

      // Assert
      expect(res.status).toBe(200);
      expect(data.ok).toBe(true);
      expect(setCookie).toContain(`${COOKIE_NAME}=`);
    });
  });
});

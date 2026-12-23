import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockCookiesGet = vi.fn();

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: mockCookiesGet,
  })),
}));

import { crearToken, verificarToken, obtenerUsuarioActual, COOKIE_NAME } from '@/lib/auth';

describe('auth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AUTH_SECRET = 'test-secret-liz-fotoestudio';
  });

  it('crea y verifica un token HMAC válido con expiración a 7 días', () => {
    // Arrange
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
    const usuario = { id: 1, nombre: 'Lizdy', email: 'liz@studio.com', rol: 'admin' };

    // Act
    const token = crearToken(usuario);
    const decoded = verificarToken(token);

    // Assert
    expect(decoded).toMatchObject(usuario);
    expect(decoded.exp).toBe(1_700_000_000_000 + 1000 * 60 * 60 * 24 * 7);
    nowSpy.mockRestore();
  });

  it('rechaza tokens alterados, firmados con otra clave o con formato inválido', () => {
    // Arrange
    const token = crearToken({ id: 2, nombre: 'Ana', email: 'ana@studio.com', rol: 'usuario' });
    const [payload] = token.split('.');

    // Assert
    expect(verificarToken(`${payload}.firma_falsa`)).toBeNull();
    expect(verificarToken('token_sin_punto')).toBeNull();
    expect(verificarToken('')).toBeNull();
    expect(verificarToken(null)).toBeNull();

    // Cambio de clave secreta en runtime
    process.env.AUTH_SECRET = 'otra-clave-secreta';
    expect(verificarToken(token)).toBeNull();
  });

  it('rechaza tokens expirados en el límite exacto', () => {
    // Arrange
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const token = crearToken({ id: 1, nombre: 'Lizdy', email: 'liz@studio.com', rol: 'admin' });
    const exp = 1_000_000 + 1000 * 60 * 60 * 24 * 7;

    // Act & Assert — en exp exacto sigue válido; +1ms expira
    nowSpy.mockReturnValue(exp);
    expect(verificarToken(token)).not.toBeNull();

    nowSpy.mockReturnValue(exp + 1);
    expect(verificarToken(token)).toBeNull();
    nowSpy.mockRestore();
  });

  it('prioriza el header Authorization Bearer sobre la cookie HTTP-only', async () => {
    // Arrange
    const usuarioBearer = { id: 10, nombre: 'Movil', email: 'm@studio.com', rol: 'usuario' };
    const tokenBearer = crearToken(usuarioBearer);
    const req = new Request('https://app.lizdyfotoestudio.com/api/test', {
      headers: { Authorization: `Bearer ${tokenBearer}` },
    });

    // Act
    const user = await obtenerUsuarioActual(req);

    // Assert
    expect(user).toMatchObject(usuarioBearer);
    expect(mockCookiesGet).not.toHaveBeenCalled();
  });

  it('lee el usuario desde la cookie cuando no hay header Bearer válido (Spy en cookies)', async () => {
    // Arrange
    const usuarioCookie = { id: 20, nombre: 'Web', email: 'w@studio.com', rol: 'admin' };
    const tokenCookie = crearToken(usuarioCookie);
    mockCookiesGet.mockImplementation((name) =>
      name === COOKIE_NAME ? { value: tokenCookie } : undefined
    );
    const req = new Request('https://app.lizdyfotoestudio.com/api/test', {
      headers: { Authorization: 'Bearer token.invalido' },
    });

    // Act
    const user = await obtenerUsuarioActual(req);

    // Assert
    expect(user).toMatchObject(usuarioCookie);
    expect(mockCookiesGet).toHaveBeenCalledWith(COOKIE_NAME);
  });
});

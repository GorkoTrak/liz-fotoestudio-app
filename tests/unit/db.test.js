import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockNeonQueryFn = vi.fn();
const mockNeonFactory = vi.fn(() => mockNeonQueryFn);

vi.mock('@neondatabase/serverless', () => ({
  neon: (...args) => mockNeonFactory(...args),
}));

import { getDB, sql } from '@/lib/db';

describe('db — resolución lazy de DATABASE_URL', () => {
  const originalUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalUrl;
    }
  });

  it('lanza un error claro si falta DATABASE_URL al pedir la conexión', () => {
    // Arrange
    delete process.env.DATABASE_URL;

    // Act & Assert
    expect(() => getDB()).toThrow('Falta configurar DATABASE_URL');
    expect(mockNeonFactory).not.toHaveBeenCalled();
  });

  it('instancia neon() con DATABASE_URL en runtime y delega consultas tagged-template', async () => {
    // Arrange
    process.env.DATABASE_URL = 'postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=require';
    mockNeonQueryFn.mockResolvedValueOnce([{ ok: 1 }]);

    // Act
    const rows = await sql`SELECT ${1} AS ok`;

    // Assert
    expect(mockNeonFactory).toHaveBeenCalledTimes(1);
    expect(mockNeonFactory).toHaveBeenCalledWith(process.env.DATABASE_URL);
    expect(mockNeonQueryFn).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([{ ok: 1 }]);
  });
});

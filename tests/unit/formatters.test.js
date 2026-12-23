import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  formatoPeso,
  formatoFecha,
  formatoHora,
  formatoRangoHora,
  sumarMinutosHora,
  generarNumeroFactura,
  labelEstadoEntrega,
} from '@/lib/formatters';

describe('formatters', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('formatoPeso', () => {
    it('formatea valores numéricos, decimales y nulos en pesos colombianos', () => {
      expect(formatoPeso(0)).toBe('$0');
      expect(formatoPeso(null)).toBe('$0');
      expect(formatoPeso(150000)).toMatch(/^\$150[.,]000$/);
      expect(formatoPeso(1234.6)).toMatch(/^\$1[.,]235$/);
    });
  });

  describe('formatoFecha', () => {
    it('formatea fechas ISO YYYY-MM-DD y maneja valores vacíos o inválidos', () => {
      expect(formatoFecha('')).toBe('—');
      expect(formatoFecha(null)).toBe('—');
      expect(formatoFecha('fecha-mala')).toBe('—');
      expect(formatoFecha('2026-03-05')).toBe('05 Mar 2026');
      expect(formatoFecha('2026-12-25T10:00:00Z')).toBe('25 Dic 2026');
    });
  });

  describe('formatoHora y formatoRangoHora', () => {
    it('convierte formato 24h a 12h AM/PM en los límites de medianoche y mediodía', () => {
      expect(formatoHora('')).toBe('—');
      expect(formatoHora('00:15:00')).toBe('12:15 AM');
      expect(formatoHora('09:30')).toBe('9:30 AM');
      expect(formatoHora('12:00')).toBe('12:00 PM');
      expect(formatoHora('15:45:00')).toBe('3:45 PM');
    });

    it('formatea rangos con o sin hora final', () => {
      expect(formatoRangoHora('', '15:00')).toBe('—');
      expect(formatoRangoHora('10:00', null)).toBe('10:00 AM');
      expect(formatoRangoHora('10:00', '11:30')).toBe('10:00 AM – 11:30 AM');
    });
  });

  describe('sumarMinutosHora', () => {
    it('suma minutos y envuelve correctamente al cruzar la medianoche', () => {
      expect(sumarMinutosHora('', 30)).toBe('');
      expect(sumarMinutosHora('10:30:00', 45)).toBe('11:15:00');
      expect(sumarMinutosHora('23:30:00', 60)).toBe('00:30:00');
    });
  });

  describe('labelEstadoEntrega', () => {
    it('mapea estados legacy y actuales a etiquetas legibles', () => {
      expect(labelEstadoEntrega('sesion_realizada')).toBe('Sesión realizada');
      expect(labelEstadoEntrega('editada')).toBe('Editada');
      expect(labelEstadoEntrega('en_edicion')).toBe('Editada');
      expect(labelEstadoEntrega('entregada')).toBe('Entregada');
      expect(labelEstadoEntrega('entregado')).toBe('Entregada');
      expect(labelEstadoEntrega('impresion')).toBe('Impresión');
      expect(labelEstadoEntrega('pendiente')).toBe('Pendiente');
      expect(labelEstadoEntrega('desconocido')).toBe('Pendiente');
    });
  });

  describe('generarNumeroFactura (Stub + Spy)', () => {
    it('genera FAC-AAAA-0001 cuando no hay facturas previas y consulta con el prefijo del año', async () => {
      // Arrange
      const stubSql = vi.fn().mockResolvedValue([]);

      // Act
      const num = await generarNumeroFactura(stubSql, 2026);

      // Assert
      expect(num).toBe('FAC-2026-0001');
      expect(stubSql).toHaveBeenCalledTimes(1);
      expect(stubSql.mock.calls[0][1]).toBe('FAC-2026-%');
    });

    it('incrementa a partir del consecutivo mayor aunque vengan desordenados o con huecos', async () => {
      // Arrange
      const stubSql = vi.fn().mockResolvedValue([
        { numero_factura: 'FAC-2026-0003' },
        { numero_factura: 'FAC-2026-0019' },
        { numero_factura: 'FAC-2026-0007' },
        { numero_factura: 'FAC-2026-CORRUPTO' },
      ]);

      // Act
      const num = await generarNumeroFactura(stubSql, 2026);

      // Assert
      expect(num).toBe('FAC-2026-0020');
    });
  });
});

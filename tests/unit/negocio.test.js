import { describe, it, expect } from 'vitest';
import {
  calcularEstadoPagoSesion,
  calcularEstadoFactura,
  calcularSaldoPendiente,
  validarAbonoContraSaldo,
  normalizarRangoFechas,
  calcularResumenIngresos,
} from '@/lib/negocio';

describe('negocio — reglas de dominio', () => {
  describe('calcularEstadoPagoSesion', () => {
    it('retorna "pagado" cuando total > 0 y abono >= total (límite exacto y excedido)', () => {
      expect(calcularEstadoPagoSesion(250000, 250000)).toBe('pagado');
      expect(calcularEstadoPagoSesion(250000, 300000)).toBe('pagado');
    });

    it('retorna "abonado" cuando hay abono parcial menor que el total', () => {
      expect(calcularEstadoPagoSesion(250000, 249999)).toBe('abonado');
      expect(calcularEstadoPagoSesion(250000, 1)).toBe('abonado');
    });

    it('retorna "reserva" cuando total es 0 y existe abono > 0', () => {
      expect(calcularEstadoPagoSesion(0, 50000)).toBe('reserva');
    });

    it('retorna "pendiente" cuando abono es 0 o nulo', () => {
      expect(calcularEstadoPagoSesion(250000, 0)).toBe('pendiente');
      expect(calcularEstadoPagoSesion(0, 0)).toBe('pendiente');
      expect(calcularEstadoPagoSesion(null, undefined)).toBe('pendiente');
    });
  });

  describe('calcularEstadoFactura', () => {
    it('clasifica correctamente pagada, abonada y pendiente en los límites', () => {
      expect(calcularEstadoFactura(100000, 100000)).toBe('pagada');
      expect(calcularEstadoFactura(100000, 120000)).toBe('pagada');
      expect(calcularEstadoFactura(100000, 99999)).toBe('abonada');
      expect(calcularEstadoFactura(100000, 0)).toBe('pendiente');
      expect(calcularEstadoFactura(0, 50000)).toBe('abonada');
    });
  });

  describe('calcularSaldoPendiente y validarAbonoContraSaldo', () => {
    it('nunca devuelve saldo negativo aunque el abono supere el total', () => {
      expect(calcularSaldoPendiente(200000, 50000)).toBe(150000);
      expect(calcularSaldoPendiente(200000, 200000)).toBe(0);
      expect(calcularSaldoPendiente(200000, 250000)).toBe(0);
    });

    it('permite abonos hasta el saldo pendiente (con tolerancia de 0.01) y rechaza excesos', () => {
      // Arrange & Act
      const exacto = validarAbonoContraSaldo(100000, 150000, 50000);
      const enTolerancia = validarAbonoContraSaldo(100000.01, 150000, 50000);
      const excedido = validarAbonoContraSaldo(100000.02, 150000, 50000);
      const reservaSinTotal = validarAbonoContraSaldo(80000, 0, 20000);

      // Assert
      expect(exacto).toEqual({ excede: false, saldoPendiente: 100000 });
      expect(enTolerancia).toEqual({ excede: false, saldoPendiente: 100000 });
      expect(excedido).toEqual({ excede: true, saldoPendiente: 100000 });
      expect(reservaSinTotal).toEqual({ excede: false, saldoPendiente: 0 });
    });
  });

  describe('normalizarRangoFechas', () => {
    it('descarta formatos inválidos y ordena desde <= hasta cuando llegan invertidas', () => {
      expect(normalizarRangoFechas('2026-12-31', '2026-12-01')).toEqual({
        desde: '2026-12-01',
        hasta: '2026-12-31',
      });
      expect(normalizarRangoFechas('31/12/2026', '2026-12-15')).toEqual({
        desde: '',
        hasta: '2026-12-15',
      });
      expect(normalizarRangoFechas(' 2026-05-01 ', ' invalida ')).toEqual({
        desde: '2026-05-01',
        hasta: '',
      });
    });
  });

  describe('calcularResumenIngresos', () => {
    it('suma ingresos, egresos y calcula utilidad neta ignorando tipos desconocidos', () => {
      // Arrange
      const movimientos = [
        { tipo: 'ingreso', monto: '300000' },
        { tipo: 'ingreso', monto: 150000 },
        { tipo: 'egreso', monto: 90000 },
        { tipo: 'otro', monto: 999999 },
      ];

      // Act
      const resumen = calcularResumenIngresos(movimientos);

      // Assert
      expect(resumen).toEqual({
        ingMes: 450000,
        egrMes: 90000,
        utilidadMes: 360000,
      });
    });
  });
});

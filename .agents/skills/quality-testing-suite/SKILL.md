---
name: quality-testing-suite
description: Diseña, refactoriza, implementa y audita suites de pruebas automatizadas de calidad en producción (Unitarias con Mocks Stub/Spy, Integración HTTP/API y Flujos E2E) con Vitest, Design for Testability, patrón AAA, principios F.I.R.S.T., valores límite y prevención de tests complacientes. Úsala al crear o ampliar pruebas de funcionalidades en liz-fotoestudio-app.
---

# Suite de Pruebas de Calidad en Producción

Guía técnica para diseñar, refactorizar y mantener pruebas automatizadas confiables en `liz-fotoestudio-app` (Next.js + vinext + Neon PostgreSQL + Vitest).

---

## 1. Arquitectura de la Suite (`tests/`)

Organiza las pruebas por niveles según la Pirámide del Testing:

```text
tests/
├── unit/          # Base rápida (ms): reglas de negocio puras, formatters, auth, validadores y servicios con Mocks (Stub/Spy)
├── integration/   # Nivel medio: handlers API (/api/*) validando contratos HTTP (200, 400, 401, 403, 404, 409, 500), persistencia simulada/aislada y seguridad
└── e2e/           # Cima (opcional): flujos críticos de interfaz en navegador real para rutas de negocio clave
```

- **Base unitaria amplia y veloz:** las pruebas unitarias deben ejecutarse en milisegundos sin red ni BD real.
- **Integración enfocada en contratos:** cada endpoint debe validar autenticación, roles, validaciones de entrada, reglas de negocio, consultas/mutaciones y respuestas HTTP exactas.

---

## 2. Design for Testability (Desacoplar para Probar)

Cuando una regla de negocio viva acoplada dentro de un Route Handler o componente React:
1. **Extrae funciones puras** (cálculos financieros, estados de pago/factura, normalización de filtros/rangos, validaciones) a módulos en `src/lib/` sin efectos secundarios.
2. **Elimina duplicación:** si varias rutas repiten una fórmula (ej. estado de pago en `sesiones` y `facturas`), unifica la lógica en un solo helper puro.
3. **Inyecta o aísla dependencias externas:** usa wrappers como `getDB()`/`sql` y `obtenerUsuarioActual()` para sustituir Neon o cookies por dobles de prueba deterministas en tests.

---

## 3. Estándares de Cada Prueba

### A. Patrón AAA (Arrange - Act - Assert)
Estructura cada caso de prueba en tres bloques claros:
- **Arrange:** preparar entradas, relojes deterministas y stubs/mocks.
- **Act:** ejecutar la función o endpoint bajo prueba.
- **Assert:** comprobar valor de retorno, estado HTTP y llamadas esperadas.

### B. Principios F.I.R.S.T.
- **Fast:** milisegundos por test; cero dependencias de red o BD productiva.
- **Independent:** limpiar mocks en `beforeEach` (`vi.clearAllMocks()`); ningún test debe depender de otro.
- **Repeatable:** usar datos y fechas deterministas (`vi.spyOn(Date, 'now')` o `vi.useFakeTimers()`).
- **Self-Validating:** resultado binario inequívoco (verde/rojo).
- **Timely:** escribir pruebas junto a cada funcionalidad o bugfix.

### C. Mocks Reales: Stub + Spy
- **Stub:** controlar exactamente qué devuelve una dependencia externa (BD, sesión, reloj) para probar tanto caminos exitosos como fallos (`mockResolvedValueOnce`, `mockRejectedValueOnce`).
- **Spy:** verificar que la lógica invocó la dependencia correcta, con los parámetros correctos y el número de veces exacto (`toHaveBeenCalledWith`, `toHaveBeenCalledTimes`), evitando falsos positivos o consultas indebidas.

### D. Cobertura de Casos Críticos (Más allá del Happy Path)
Por cada regla de negocio y endpoint prueba obligatoriamente:
1. **Happy Path:** operación válida estándar.
2. **Boundary Values (Valores Límite):** exactamente en la frontera (`total === 0`, `abono === total`, `abono === total - 1`, `abono > saldo + 0.01`, `monto <= 0`, `pass.length === 3` vs `4`, `id === 0`).
3. **Seguridad y Errores:** sin token (`401`), rol insuficiente (`403`), recurso inexistente (`404`), conflicto de horario (`409`), error inesperado de BD (`500`).

---

## 4. Auditoría contra "Tests Complacientes" (Anti-Pattern)

Un **test complaciente** copia lo que el código hace actualmente en vez de validar lo que el negocio exige.

Lista de control antes de aprobar cualquier prueba:
1. **Aserciones basadas en reglas del negocio:** verifica el resultado correcto según el dominio (ej. *"no permitir abonar más que el saldo pendiente"*), nunca ajustando el `expect` a un bug existente.
2. **Verificación de mutación (Prueba de Fuego):** si rompes una fórmula, validación, filtro o código HTTP en `src/`, las pruebas relacionadas deben fallar inmediatamente en rojo.
3. **Sin aserciones vacías:** nunca validar solo `toBeDefined()` o `status < 500` cuando se conoce el contrato exacto.
4. **Mocks fieles al entorno real:** los stubs deben devolver tipos y formas equivalentes a las que retorna PostgreSQL/Neon (`::text`, `::numeric`, `::int`, arrays vacíos `[]`).

---

## 5. Ejecución

```bash
npm test              # Toda la suite (unit + integration)
npm run test:unit     # Solo pruebas unitarias rápidas
npm run test:int      # Solo pruebas de integración de API
npm run test:watch    # Modo observador durante el desarrollo
```

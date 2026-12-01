# AGENTS.md — Contrato de Ingeniería para SALMATECONS (Proyecto de Grado)

> **Este archivo es la fuente de verdad.** Todo agente de IA DEBE leerlo completo ANTES de diseñar, escribir, refactorizar o revisar cualquier código de este repositorio.
> Si una decisión de negocio o arquitectura no está cubierta aquí, consulta primero los documentos de referencia oficiales (Sección 1) o **PARE y pregunte**. No improvise.

---

## 1. Resumen del Proyecto y Fuentes de Verdad (Sinergia Tesis ↔ Código)

**SALMATECONS** es el sistema web integral de gestión de recursos, presupuestos, programación temporal y seguimiento físico-financiero de obras civiles para la empresa constructora **Salmatecons** (Cochabamba, Bolivia), desarrollado como **Proyecto de Grado** bajo el **Proceso Unificado Ágil (AUP)**.

### Documentación Oficial de Referencia (Lectura Obligatoria)

- **Documento Principal de Tesis (Word):**
  `/home/svfabio/university/07-profile/01-perfil/avanzando/Proyecto_de_Grado_Salmatecons.docx`
  _(Para inspeccionarlo desde terminal sin corromper formato: `python3` con `python-docx` o `unzip -p ... word/document.xml`. Contiene el Capítulo I [Objetivos y Alcance registrados — NO alterar], Capítulo III [Auditoría Arbieto, Tabla 15, Tabla 16, RF01–RF15, RNF01–RNF05] y Capítulo IV [Product Backlog de 36 HUs en 7 Épicas, Modelo Conceptual, Lógico 3FN y Físico])._
- **Guía Visual UI/UX Oficial (36 Mockups Retina):**
  `/home/svfabio/university/07-profile/01-perfil/avanzando/assets/mockups/hu-01.png` … `hu-36.png`
  _(Diseño minimalista de alta precisión estilo ElevenLabs / Linear / shadcn-ui con iconografía SVG limpia, RBAC en barra lateral, Diagrama Gantt + Red AON, optimizador visual de barras de acero de 12 m, asistencia móvil táctil offline `48×48 px`, Semáforo de destajo, Curva S EVM y Portal del Cliente con visor visual 3D por etapas constructivas)._
- **Referencia DDL SQL (27 Tablas):**
  `/home/svfabio/university/07-profile/01-perfil/avanzando/assets/modelo_fisico_salmatecons.sql`
- **Documentación viva de BD en este repositorio:**
  `documentos/bd/erd.md` y `documentos/bd/diccionario-datos.md`

---

## 2. Stack Técnico (Adaptado al Repositorio Oficial)

| Capa                     | Tecnología                                             | Propósito y Restricciones                                                                                                                                                                       |
| ------------------------ | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Backend**              | **NestJS 11** (Node.js + TypeScript)                   | API REST, RBAC Guards, motor APU/CPM/EVM, importación Excel (`.xlsx`), generación de PDFs (`Certificado de Avance`, `Liquidación Final`), sincronización Outbox idempotente.                    |
| **Frontend**             | **Angular 21** (TypeScript + Tailwind / Design Tokens) | SPA + **PWA Offline-First** (`@angular/service-worker` + **IndexedDB** cola Outbox FIFO), interfaz fiel a los 36 mockups (`hu-01`..`hu-36`).                                                    |
| **Base de Datos**        | **PostgreSQL 16** (Docker local / Neon cloud)          | Motor único de persistencia. Precisión `NUMERIC(14,4)` para costos/volúmenes, `JSONB` con índice GIN para cómputos/actas, triggers ACID de **Kardex CPP** y políticas **RLS** por proyecto/rol. |
| **ORM / Acceso a Datos** | **Prisma** (+ migraciones SQL para RLS/triggers)       | Capa de repositorios obligatoria en `backend/src/repositories/` o `backend/src/<módulo>/<módulo>.repository.ts`. Prohibidas queries dispersas en controllers o services.                        |
| **Archivos / Fotos**     | **Cloudinary** (o S3 compatible por env)               | Evidencia fotográfica de avances de obra y respaldos PDF. **NUNCA** almacenar archivos binarios dentro de PostgreSQL.                                                                           |
| **Lenguaje**             | **TypeScript estricto en todo el stack**               | Contratos compartidos e interfaces explícitas.                                                                                                                                                  |

---

## 3. Reglas de Calidad de Código (Cero Code Smells)

### Tipado Estricto — PROHIBIDO `any`

- **PROHIBIDO `any`** en todo el backend y frontend (`eslint` / `tsc` estricto).
- Todo payload, respuesta y evento tiene DTO, interfaz o tipo explícito.
- Para datos dinámicos (`JSONB` de cómputos métricos, filas de Excel importado, claims JWT): usar `unknown` y validarlos con `class-validator` o `zod` ANTES de operar.

### Arquitectura Limpia y Anti-Code-Smells

- **Capas estrictas en NestJS:** `Controller → Service → Repository → Prisma`. Cada capa habla solo con la inmediata inferior. Un controller NUNCA importa Prisma ni un repository. Un repository NUNCA contiene lógica de negocio.
- **Sin duplicación (DRY):** extraer helpers puros y motores de cálculo deterministas (APU, Cortes de Acero 12 m, CPM Forward/Backward Pass, Kardex CPP, Semáforo Destajo, EVM) como módulos/funciones de dominio sin efectos secundarios para testearlos al 100%.
- **Funciones pequeñas y cohesivas:** retorno temprano (early returns), anidamiento superficial (máximo 2–3 niveles), sin funciones monolíticas ni `switch/if-else` gigantes para variantes (usar mapas/tablas de estrategias).
- **Sin valores mágicos:** constantes de dominio explícitas (ej. `MAX_MERMA_APU = 0.30`, `BARRA_COMERCIAL_M = 12`, `UMBRAL_SEMAFORO_VERDE = 0.90`, `UMBRAL_SEMAFORO_AMARILLO = 0.75`, `RETENCION_GARANTIA_DEFAULT = 0.05`).
- **`async/await` siempre:** prohibidos callbacks anidados y cadenas `.then()`.
- **Manejo explícito de errores:** clases de error de dominio tipadas (`AppError` con `statusCode` y `code`). Cero `catch` vacíos, cero `console.log` en producción (usar `Logger` de NestJS), cero stack traces expuestos al cliente.
- **Sin archivos muertos ni scripts sueltos** en la raíz; utilidades en `scripts/`.

---

## 4. Épicas y Módulos del Sistema (36 HUs del Capítulo IV)

| #     | Épica                                          | HUs               | Dominio y Alcance Funcional                                                                                                                                                                                                                                                                                                                                                                      |
| ----- | ---------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **1** | **Seguridad y Offline-First**                  | `HU-01` – `HU-03` | Autenticación JWT + bloqueo por intentos, gestión de usuarios/roles (`ADMIN`, `GERENTE`, `ALMACENERO`, `CAPATAZ`) y asignación M:N a frentes de obra (RLS), gestor de cola Outbox en IndexedDB con idempotencia y resolución de conflictos.                                                                                                                                                      |
| **2** | **Proyectos y Presupuestos APU Versionados**   | `HU-04` – `HU-15` | Proyectos multi-estado, catálogo maestro de insumos + importación Excel `.xlsx`, rubros jerárquicos, cómputos métricos paramétricos con deducción de vanos (`CHECK` cimientos ≥ 0.40×0.60 m), **planilla optimizada de cortes de acero 12 m**, matrices APU + clonado y cascada CABOCO, versionado congelable de presupuestos, órdenes de cambio/adicionales y explosión consolidada de insumos. |
| **3** | **Programación Temporal CPM Dinámica**         | `HU-16` – `HU-18` | Ajuste interactivo de obreros por actividad (`Duración = ceil(Volumen / (Rendimiento × Obreros))`), precedencias tecnológicas (`FS`, `SS`, `FF`) con esperas obligatorias de curado (24–48 h) y detección de ciclos (DAG), vista sincronizada **Tabla CPM + Diagrama Gantt + Red AON**.                                                                                                          |
| **4** | **Almacén, Kardex CPP y Desvíos**              | `HU-19` – `HU-23` | Kardex continuo físico-valorado con alertas de Punto de Reorden (ROP), ingresos por nota de remisión con recálculo atómico de CPP, vales digitales de salida imputados obligatoriamente a un `item_obra`, registro de mermas/devoluciones y reasignación de remanentes solo desde obras cerradas, comparativo Planificado (APU) vs. Real (Vales).                                                |
| **5** | **Mano de Obra, Planillas y Destajo**          | `HU-24` – `HU-28` | Nómina de jornaleros y anticipos, captura diaria de asistencia offline (`1.0`, `0.5`, `0.0`) con botones táctiles `≥ 48×48 px`, liquidación periódica (`SEMANAL`, `QUINCENAL`, `MENSUAL`), contratos a destajo con retención del **5% de Fondo de Garantía**, certificación en campo y **Semáforo de Desempeño** (Verde ≥ 90%, Amarillo 75–89%, Rojo < 75% bloquea pagos).                       |
| **6** | **Avance, Evidencia Fotográfica y Cierre**     | `HU-29` – `HU-32` | Registro de avance físico-financiero por ítem sin sobre-ejecución + fotos georreferenciadas/fechadas, emisión de **Certificado de Avance PDF**, **Actas de Recepción Provisional y Definitiva** (observaciones y periodo de garantía), y **Liquidación Final** (`Contrato + Adicionales − Ejecutado`).                                                                                           |
| **7** | **Panel Multi-Proyecto, EVM y Portal Cliente** | `HU-33` – `HU-36` | Tablero gerencial multi-proyecto, seguimiento **EVM y Curva S** (`PV`, `EV`, `AC`, `SPI`, `CPI`), generación/revocación de enlaces públicos temporales y **Portal del Cliente** (solo lectura, modelo visual 3D simplificado por etapas, avance por rubro y fotos aprobadas; **cero exposición de costos internos, APUs ni planillas**).                                                         |

---

## 5. Reglas de Negocio No Negociables

1. **Trazabilidad financiera exacta:** Todo monto y volumen en PostgreSQL usa `NUMERIC(14,4)` (o `NUMERIC(14,2)` en totales), jamás `FLOAT`/`DOUBLE`.
2. **RBAC + RLS obligatorio en servidor:** Cada endpoint NestJS valida rol mediante `JwtAuthGuard` + `RolesGuard`, y las consultas por frente aplican aislamiento por proyecto asignado (capataz y almacenero solo ven sus obras asignadas).
3. **Inmutabilidad de línea base y cierres:** Una versión de presupuesto `APROBADA`, un `CertificadoAvance` emitido o una `PlanillaLiquidacion` aprobada son de solo lectura. Cambios contractuales posteriores van por `OrdenCambio`.
4. **Cierre de obra estricto:** No se permite emitir `ActaRecepcion DEFINITIVA` ni aprobar `LiquidacionFinal` si no existe `ActaRecepcion PROVISIONAL` previa con **cero** observaciones pendientes.
5. **Integridad de Almacén:** Un egreso (`EGRESO`) SIEMPRE requiere `item_id` imputado y saldo suficiente. Está prohibido transferir stock entre dos obras activas en ejecución; solo se admite reasignar remanentes desde obras en estado `ENTREGADA`.
6. **Aislamiento del Portal Cliente:** El endpoint público del cliente (`EnlaceCliente`) filtra estrictamente hacia DTOs públicos (`porcentaje_avance`, `estado`, `etapas_3d`, `fotos` con `visible_cliente = true`). Prohibido filtrar `precio_unitario`, `composicion_apu`, `kardex_saldo` o `planilla_liquidacion`.
7. **Idempotencia Offline-First:** Toda mutación generada en campo offline (`asistencia_jornal`, `movimiento_almacen`, `avance_item`, `avance_destajo`) porta un `UUID` generado por el cliente y se procesa idempotentemente en orden cronológico FIFO.

---

## 6. TDD Estricto, Documentación de BD y Commits

### Flujo TDD Obligatorio

1. **RED:** Escribir primero el test unitario (`*.spec.ts`) o de integración que falla por la razón correcta.
2. **GREEN:** Implementar el código mínimo limpio y tipado para pasarlo.
3. **REFACTOR:** Eliminar duplicación y mejorar legibilidad manteniendo la suite en verde.

### Gates de Verificación Local (antes de cada commit)

- **Backend:** `cd backend && pnpm run lint && pnpm exec tsc --noEmit && pnpm run test && pnpm run build`
- **Frontend:** `cd frontend && pnpm run lint && pnpm run test && pnpm run build`
- **Base de datos viva:** Todo cambio en `backend/prisma/schema.prisma` o migraciones SQL DEBE actualizar en el **mismo commit**:
  1. `documentos/bd/erd.md` (diagrama Mermaid ER completo)
  2. `documentos/bd/diccionario-datos.md` (tablas, columnas, tipos, FKs, reglas)

### Convenciones de Commits

- Conventional Commits únicamente: `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`.
- Prohibido añadir `"Co-Authored-By"` o firmas de IA en los commits.
- Un commit = una unidad de trabajo coherente (código + tests + docs de BD).

---

## 7. Qué NO Debe Hacer la IA NUNCA

- ❌ Usar `any` en TypeScript (backend o frontend).
- ❌ Usar `FLOAT` para dinero/volúmenes o guardar binarios/fotos dentro de PostgreSQL.
- ❌ Exponer endpoints sin `@Roles()` / `JwtAuthGuard` o exponer costos internos en el Portal Cliente.
- ❌ Permitir sobre-ejecución física, egresos sin ítem imputado, ciclos en el grafo CPM o recepción definitiva con observaciones abiertas.
- ❌ Romper la jerarquía de capas (`Controller → Service → Repository → Prisma`).
- ❌ Escribir lógica de dominio sin tests previos (TDD) ni omitir `tsc --noEmit` en specs del backend.
- ❌ Modificar `schema.prisma` sin actualizar `documentos/bd/erd.md` y `documentos/bd/diccionario-datos.md`.
- ❌ Hardcodear credenciales, tokens o URLs secretas en código (siempre `.env`).
- ❌ Alterar los objetivos o alcance registrados en el Capítulo I del Word de tesis sin instrucción explícita.

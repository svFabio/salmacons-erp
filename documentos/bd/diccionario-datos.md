# Diccionario de Datos — SALMATECONS (27 Tablas en 3FN)

> Sincronizado con `backend/prisma/schema.prisma`, `backend/prisma/sql/001_salmatecons_rls_and_triggers.sql` y la Tabla 22 del Capítulo IV de la tesis.

---

## 1. Épica 1: Seguridad, Roles y Asignación de Obras

### Tabla: `usuarios`

Cuentas con acceso RBAC y control de bloqueo tras 5 intentos fallidos (`HU-01`, `HU-02`).

| Columna                 | Tipo PostgreSQL | Nullable | Relación | Descripción                                  |
| ----------------------- | --------------- | -------- | -------- | -------------------------------------------- |
| id                      | UUID            | No       | PK       | Identificador único del usuario.             |
| email                   | VARCHAR(120)    | No       | UNIQUE   | Correo de autenticación.                     |
| password_hash           | TEXT            | No       | —        | Hash bcrypt de la contraseña.                |
| nombre_completo         | VARCHAR(120)    | No       | —        | Nombre y apellido del operador.              |
| rol                     | rol_usuario     | No       | —        | `ADMIN`, `GERENTE`, `ALMACENERO`, `CAPATAZ`. |
| activo                  | BOOLEAN         | No       | —        | Estado lógico de la cuenta.                  |
| intentos_fallidos       | INTEGER         | No       | —        | Contador de fallos consecutivos.             |
| bloqueado_hasta         | TIMESTAMPTZ     | Sí       | —        | Ventana de bloqueo temporal (5 min).         |
| created_at / updated_at | TIMESTAMPTZ     | No       | —        | Auditoría temporal.                          |

### Tabla: `clientes`

Propietarios o contratantes de obras civiles.

| Columna      | Tipo PostgreSQL | Nullable | Relación | Descripción                |
| ------------ | --------------- | -------- | -------- | -------------------------- |
| id           | UUID            | No       | PK       | Identificador del cliente. |
| razon_social | VARCHAR(150)    | No       | —        | Nombre o razón social.     |
| nit_ci       | VARCHAR(25)     | No       | UNIQUE   | NIT o Cédula de Identidad. |
| telefono     | VARCHAR(30)     | Sí       | —        | Teléfono de contacto.      |

### Tabla: `proyectos`

Unidad central de gestión presupuestaria, inventario, cronograma y cierre (`HU-04`, `HU-05`).

| Columna      | Tipo PostgreSQL | Nullable | Relación                    | Descripción                                                                  |
| ------------ | --------------- | -------- | --------------------------- | ---------------------------------------------------------------------------- |
| id           | UUID            | No       | PK                          | Identificador del proyecto.                                                  |
| cliente_id   | UUID            | No       | FK `clientes.id` (RESTRICT) | Cliente contratante.                                                         |
| nombre       | VARCHAR(120)    | No       | —                           | Nombre de la obra civil.                                                     |
| ubicacion    | VARCHAR(150)    | No       | —                           | Dirección o lote en Cochabamba.                                              |
| fecha_inicio | DATE            | No       | —                           | Inicio contractual.                                                          |
| plazo_dias   | INTEGER         | No       | CHECK 1..1825               | Plazo de ejecución en días.                                                  |
| estado       | estado_obra     | No       | —                           | `PLANIFICACION`, `EN_EJECUCION`, `EN_RECEPCION`, `EN_GARANTIA`, `ENTREGADA`. |

### Tabla: `proyecto_asignacion`

Relación M:N que gobierna las políticas RLS para Capataz y Almacenero (`HU-02`).

| Columna     | Tipo PostgreSQL | Nullable | Relación              | Descripción                |
| ----------- | --------------- | -------- | --------------------- | -------------------------- |
| usuario_id  | UUID            | No       | PK, FK `usuarios.id`  | Usuario de campo asignado. |
| proyecto_id | UUID            | No       | PK, FK `proyectos.id` | Frente de obra autorizado. |

---

## 2. Épica 2: Catálogo, Cómputos Métricos y Presupuestos APU

### Tabla: `insumos`

Catálogo maestro de recursos atómicos (`HU-06`–`HU-08`).

| Columna      | Tipo PostgreSQL | Nullable | Relación   | Descripción                                 |
| ------------ | --------------- | -------- | ---------- | ------------------------------------------- |
| id           | UUID            | No       | PK         | Identificador del insumo.                   |
| codigo       | VARCHAR(20)     | No       | UNIQUE     | Código normalizado (ej. `MAT-001`).         |
| descripcion  | VARCHAR(150)    | No       | —          | Descripción técnica.                        |
| tipo         | tipo_insumo     | No       | —          | `MATERIAL`, `MANO_OBRA`, `EQUIPO`.          |
| unidad       | VARCHAR(15)     | No       | —          | Unidad de medida (`bls`, `kg`, `m3`, `hr`). |
| precio_base  | NUMERIC(14,4)   | No       | CHECK > 0  | Precio unitario de referencia en Bs.        |
| stock_minimo | NUMERIC(14,4)   | No       | CHECK >= 0 | Umbral de Punto de Reorden (ROP).           |
| proveedor    | VARCHAR(120)    | Sí       | —          | Proveedor habitual.                         |
| activo       | BOOLEAN         | No       | —          | Baja lógica si posee historial.             |

### Tabla: `presupuesto_version`

Control de versiones e inmutabilidad de la línea base aprobada (`HU-13`).

| Columna        | Tipo PostgreSQL    | Nullable | Relación                            | Descripción                          |
| -------------- | ------------------ | -------- | ----------------------------------- | ------------------------------------ |
| id             | UUID               | No       | PK                                  | Identificador de versión.            |
| proyecto_id    | UUID               | No       | FK `proyectos.id`                   | Proyecto propietario.                |
| numero_version | INTEGER            | No       | UNIQUE(proyecto_id, numero_version) | Correlativo (1, 2...).               |
| estado         | estado_presupuesto | No       | —                                   | `BORRADOR`, `APROBADA`, `HISTORICA`. |
| monto_total    | NUMERIC(14,2)      | No       | —                                   | Total consolidado en Bs.             |

### Tabla: `presupuesto_rubro`

Agrupación jerárquica de ítems constructivos (`HU-09`).

| Columna    | Tipo PostgreSQL | Nullable | Relación                    | Descripción                         |
| ---------- | --------------- | -------- | --------------------------- | ----------------------------------- |
| id         | UUID            | No       | PK                          | Identificador del rubro.            |
| version_id | UUID            | No       | FK `presupuesto_version.id` | Versión del presupuesto.            |
| codigo     | VARCHAR(20)     | No       | —                           | Código jerárquico (ej. `01`).       |
| nombre     | VARCHAR(120)    | No       | —                           | Nombre del rubro (ej. Obra Gruesa). |
| orden      | INTEGER         | No       | —                           | Orden de presentación.              |

### Tabla: `item_obra`

Partidas constructivas con cómputos JSONB y rendimiento para CPM (`HU-09`, `HU-10`, `HU-16`).

| Columna            | Tipo PostgreSQL | Nullable | Relación                  | Descripción                              |
| ------------------ | --------------- | -------- | ------------------------- | ---------------------------------------- |
| id                 | UUID            | No       | PK                        | Identificador de la partida.             |
| rubro_id           | UUID            | No       | FK `presupuesto_rubro.id` | Rubro padre.                             |
| codigo             | VARCHAR(20)     | No       | —                         | Código de partida (ej. `01.03`).         |
| descripcion        | VARCHAR(200)    | No       | —                         | Descripción constructiva.                |
| unidad             | VARCHAR(15)     | No       | —                         | Unidad de medición (`m2`, `m3`, `glb`).  |
| volumen_neto       | NUMERIC(14,4)   | No       | —                         | Cantidad neta tras deducir vanos.        |
| precio_unitario    | NUMERIC(14,4)   | No       | —                         | Precio unitario calculado por APU.       |
| rendimiento_diario | NUMERIC(10,4)   | No       | —                         | Unidades/día por obrero (motor CPM).     |
| metadata           | JSONB           | No       | GIN Index                 | Detalle dimensional y vanos descontados. |

### Tabla: `composicion_apu`

Receta unitaria ítem-insumo con merma controlada (`HU-12`).

| Columna      | Tipo PostgreSQL | Nullable | Relación          | Descripción                            |
| ------------ | --------------- | -------- | ----------------- | -------------------------------------- |
| id           | UUID            | No       | PK                | Identificador de composición.          |
| item_id      | UUID            | No       | FK `item_obra.id` | Partida constructiva.                  |
| insumo_id    | UUID            | No       | FK `insumos.id`   | Insumo componente.                     |
| rendimiento  | NUMERIC(14,4)   | No       | CHECK > 0         | Cantidad requerida por unidad de ítem. |
| factor_merma | NUMERIC(5,4)    | No       | CHECK 0..0.30     | Merma operacional (0%–30%).            |
| subtotal     | NUMERIC(14,4)   | No       | —                 | Costo parcial del insumo en el APU.    |

### Tabla: `planilla_corte_acero`

Optimización de corte de barras comerciales de 12 metros (`HU-11`).

| Columna               | Tipo PostgreSQL | Nullable | Relación          | Descripción                              |
| --------------------- | --------------- | -------- | ----------------- | ---------------------------------------- |
| id                    | UUID            | No       | PK                | Identificador de fila de corte.          |
| item_id               | UUID            | No       | FK `item_obra.id` | Partida estructural vinculada.           |
| diametro_mm           | NUMERIC(5,2)    | No       | —                 | Diámetro nominal de barra.               |
| longitud_pieza_m      | NUMERIC(6,2)    | No       | CHECK 0..12.0     | Largo unitario de corte (m).             |
| cantidad_piezas       | INTEGER         | No       | CHECK > 0         | Piezas requeridas.                       |
| barras_12m_requeridas | INTEGER         | No       | —                 | Total de barras comerciales optimizadas. |
| merma_pct             | NUMERIC(5,2)    | No       | —                 | Porcentaje de despunte resultante.       |

### Tabla: `orden_cambio`

Adicionales o ampliaciones aprobadas sin alterar la línea base (`HU-14`).

| Columna         | Tipo PostgreSQL | Nullable | Relación          | Descripción                       |
| --------------- | --------------- | -------- | ----------------- | --------------------------------- |
| id              | UUID            | No       | PK                | Identificador de orden de cambio. |
| proyecto_id     | UUID            | No       | FK `proyectos.id` | Obra modificada.                  |
| item_id         | UUID            | Sí       | FK `item_obra.id` | Partida afectada (si aplica).     |
| codigo          | VARCHAR(20)     | No       | —                 | Código correlativo (`OC-001`).    |
| descripcion     | TEXT            | No       | —                 | Justificación técnica.            |
| monto_adicional | NUMERIC(14,2)   | No       | —                 | Variación monetaria en Bs.        |
| aprobada        | BOOLEAN         | No       | —                 | Solo aprobadas ajustan el techo.  |

---

## 3. Épica 3: Programación Temporal CPM

### Tabla: `actividad_cpm`

Nodos del grafo AON acoplados a dotación de obreros (`HU-16`, `HU-18`).

| Columna                 | Tipo PostgreSQL | Nullable | Relación          | Descripción                               |
| ----------------------- | --------------- | -------- | ----------------- | ----------------------------------------- |
| id                      | UUID            | No       | PK                | Identificador de actividad.               |
| proyecto_id             | UUID            | No       | FK `proyectos.id` | Obra programada.                          |
| item_id                 | UUID            | Sí       | FK `item_obra.id` | Partida asociada.                         |
| nombre                  | VARCHAR(150)    | No       | —                 | Nombre de la tarea.                       |
| obreros_asignados       | INTEGER         | No       | —                 | Tamaño de cuadrilla asignada.             |
| duracion_dias           | INTEGER         | No       | —                 | Duración calculada por rendimiento.       |
| es, ef, ls, lf, holgura | INTEGER         | No       | —                 | Cotas tempranas, tardías y holgura total. |

### Tabla: `precedencia_cpm`

Aristas dirigidas acíclicas con tiempo de espera de curado (`HU-17`).

| Columna        | Tipo PostgreSQL  | Nullable | Relación                  | Descripción                                 |
| -------------- | ---------------- | -------- | ------------------------- | ------------------------------------------- |
| predecesora_id | UUID             | No       | PK, FK `actividad_cpm.id` | Actividad antecesora.                       |
| sucesora_id    | UUID             | No       | PK, FK `actividad_cpm.id` | Actividad sucesora (`<> predecesora_id`).   |
| tipo           | tipo_precedencia | No       | —                         | `FS`, `SS`, `FF`.                           |
| lag_dias       | INTEGER          | No       | CHECK 0..60               | Espera tecnológica (ej. 2 días curado 48h). |

---

## 4. Épica 4: Almacén y Kardex CPP

### Tabla: `kardex_saldo`

Existencia física y Costo Promedio Ponderado vigente por obra/material con RLS (`HU-19`).

| Columna        | Tipo PostgreSQL | Nullable | Relación          | Descripción                       |
| -------------- | --------------- | -------- | ----------------- | --------------------------------- |
| id             | UUID            | No       | PK                | Identificador del saldo.          |
| proyecto_id    | UUID            | No       | FK `proyectos.id` | Frente de obra.                   |
| insumo_id      | UUID            | No       | FK `insumos.id`   | Material inventariado.            |
| saldo_cantidad | NUMERIC(14,4)   | No       | CHECK >= 0        | Stock físico disponible.          |
| cpp_actual     | NUMERIC(14,4)   | No       | CHECK >= 0        | Costo Promedio Ponderado vigente. |

### Tabla: `movimiento_almacen`

Libro mayor inmutable de entradas, salidas imputadas, mermas y remanentes (`HU-20`–`HU-23`).

| Columna            | Tipo PostgreSQL | Nullable | Relación             | Descripción                                              |
| ------------------ | --------------- | -------- | -------------------- | -------------------------------------------------------- |
| id                 | UUID            | No       | PK                   | UUID generado en cliente (idempotencia).                 |
| kardex_id          | UUID            | No       | FK `kardex_saldo.id` | Saldo afectado (trigger CPP).                            |
| item_id            | UUID            | Sí       | FK `item_obra.id`    | Obligatorio en `EGRESO`.                                 |
| proyecto_origen_id | UUID            | Sí       | FK `proyectos.id`    | Obra cerrada origen en `REMANENTE`.                      |
| tipo               | tipo_movimiento | No       | —                    | `INGRESO`, `EGRESO`, `MERMA`, `DEVOLUCION`, `REMANENTE`. |
| cantidad           | NUMERIC(14,4)   | No       | CHECK > 0            | Volumen movido.                                          |
| costo_unitario     | NUMERIC(14,4)   | No       | —                    | Costo de compra o CPP vigente.                           |
| nro_remision       | VARCHAR(30)     | Sí       | —                    | Nota de entrega de proveedor.                            |
| motivo             | TEXT            | Sí       | —                    | Respaldo de merma/devolución.                            |

---

## 5. Épica 5: Mano de Obra, Planillas y Destajo

### Tablas: `trabajadores`, `asistencia_jornal`, `anticipo_trabajador`, `planilla_liquidacion`

Nómina de jornaleros, partes diarios offline (`1.0`, `0.5`, `0.0`), adelantos y liquidaciones periódicas (`HU-24`–`HU-26`).

- `trabajadores`: `id` (PK), `ci` (UNIQUE), `nombre_completo`, `categoria`, `jornal_diario`, `activo`.
- `asistencia_jornal`: `id` (PK UUID offline), `proyecto_id` (FK), `trabajador_id` (FK), `fecha`, `fraccion` (`0.0 | 0.5 | 1.0`), `observacion`, `UNIQUE(proyecto_id, trabajador_id, fecha)`.
- `anticipo_trabajador`: `id` (PK), `proyecto_id` (FK), `trabajador_id` (FK), `fecha`, `monto`, `observacion`.
- `planilla_liquidacion`: `id` (PK), `proyecto_id` (FK), `periodicidad` (`SEMANAL | QUINCENAL | MENSUAL`), `fecha_inicio`, `fecha_fin`, `total_liquido`, `aprobada`.

### Tablas: `contrato_destajo` y `avance_destajo`

Subcontratos por m2, Semáforo de Desempeño y retención del 5% de Fondo de Garantía (`HU-27`, `HU-28`).

- `contrato_destajo`: `id` (PK), `proyecto_id` (FK), `item_id` (FK), `contratista`, `precio_pactado`, `cantidad_contratada`, `pct_garantia` (default `5.00`), `fecha_inicio`, `fecha_fin`.
- `avance_destajo`: `id` (PK UUID offline), `contrato_id` (FK), `fecha`, `cantidad_medida`, `monto_retenido_garantia`, `semaforo` (`VERDE | AMARILLO | ROJO`), `garantia_liberada`.

---

## 6. Épicas 6 y 7: Avance, Evidencia, Cierre y Portal del Cliente

### Tablas: `certificado_avance`, `avance_item`, `evidencia_fotografica`

Control físico-financiero sin sobre-ejecución, fotos en Cloudinary y respaldo PDF (`HU-29`, `HU-30`).

- `certificado_avance`: `id` (PK), `proyecto_id` (FK), `numero_correlativo`, `fecha_corte`, `monto_periodo`, `porcentaje_acumulado`.
- `avance_item`: `id` (PK UUID offline), `item_id` (FK), `certificado_id` (FK nullable), `fecha`, `cantidad_ejecutada`, `monto_ejecutado`.
- `evidencia_fotografica`: `id` (PK UUID offline), `avance_item_id` (FK), `cloudinary_url`, `descripcion`, `visible_cliente`, `tomada_en`.

### Tablas: `acta_recepcion`, `liquidacion_final`, `enlace_cliente`

Recepción provisional/definitiva, liquidación final y portal público seguro (`HU-31`, `HU-32`, `HU-35`, `HU-36`).

- `acta_recepcion`: `id` (PK), `proyecto_id` (FK), `tipo` (`PROVISIONAL | DEFINITIVA`), `fecha_acta`, `dias_garantia`, `observaciones` (JSONB), `UNIQUE(proyecto_id, tipo)`.
- `liquidacion_final`: `id` (PK), `proyecto_id` (PK/UNIQUE FK), `monto_contratado`, `monto_adicionales`, `monto_ejecutado`, `saldo_final`, `aprobada_en`.
- `enlace_cliente`: `id` (PK), `proyecto_id` (FK), `token_hash` (UNIQUE), `expira_en`, `activo`.

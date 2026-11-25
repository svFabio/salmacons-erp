# Diagrama Entidad-Relación (ERD) — SALMATECONS

```mermaid
erDiagram
    Usuario {
        Uuid id PK
        String email UK
        String passwordHash
        String nombreCompleto
        RolUsuario rol
        Boolean activo
        Int intentosFallidos
        DateTime bloqueadoHasta
    }
    Cliente {
        Uuid id PK
        String razonSocial
        String nitCi UK
        String telefono
    }
    Proyecto {
        Uuid id PK
        Uuid clienteId FK
        String nombre
        String ubicacion
        Date fechaInicio
        Int plazoDias
        EstadoObra estado
    }
    ProyectoAsignacion {
        Uuid usuarioId PK, FK
        Uuid proyectoId PK, FK
    }
    Insumo {
        Uuid id PK
        String codigo UK
        String descripcion
        TipoInsumo tipo
        String unidad
        Decimal precioBase
        Decimal stockMinimo
        String proveedor
        Boolean activo
    }
    PresupuestoVersion {
        Uuid id PK
        Uuid proyectoId FK
        Int numeroVersion
        EstadoPresupuesto estado
        Decimal montoTotal
    }
    PresupuestoRubro {
        Uuid id PK
        Uuid versionId FK
        String codigo
        String nombre
        Int orden
    }
    ItemObra {
        Uuid id PK
        Uuid rubroId FK
        String codigo
        String descripcion
        String unidad
        Decimal volumenNeto
        Decimal precioUnitario
        Decimal rendimientoDiario
        Json metadata
    }
    ComposicionApu {
        Uuid id PK
        Uuid itemId FK
        Uuid insumoId FK
        Decimal rendimiento
        Decimal factorMerma
        Decimal subtotal
    }
    PlanillaCorteAcero {
        Uuid id PK
        Uuid itemId FK
        Decimal diametroMm
        Decimal longitudPiezaM
        Int cantidadPiezas
        Int barras12mRequeridas
        Decimal mermaPct
    }
    OrdenCambio {
        Uuid id PK
        Uuid proyectoId FK
        Uuid itemId FK
        String codigo
        String descripcion
        Decimal montoAdicional
        Boolean aprobada
    }
    ActividadCpm {
        Uuid id PK
        Uuid proyectoId FK
        Uuid itemId FK
        String nombre
        Int obrerosAsignados
        Int duracionDias
        Int es
        Int ef
        Int ls
        Int lf
        Int holgura
    }
    PrecedenciaCpm {
        Uuid predecesoraId PK, FK
        Uuid sucesoraId PK, FK
        TipoPrecedencia tipo
        Int lagDias
    }
    KardexSaldo {
        Uuid id PK
        Uuid proyectoId FK
        Uuid insumoId FK
        Decimal saldoCantidad
        Decimal cppActual
    }
    MovimientoAlmacen {
        Uuid id PK
        Uuid kardexId FK
        Uuid itemId FK
        Uuid proyectoOrigenId FK
        TipoMovimiento tipo
        Decimal cantidad
        Decimal costoUnitario
        String nroRemision
        String motivo
        DateTime registradoEn
    }
    Trabajador {
        Uuid id PK
        String ci UK
        String nombreCompleto
        String categoria
        Decimal jornalDiario
        Boolean activo
    }
    AsistenciaJornal {
        Uuid id PK
        Uuid proyectoId FK
        Uuid trabajadorId FK
        Date fecha
        Decimal fraccion
        String observacion
    }
    AnticipoTrabajador {
        Uuid id PK
        Uuid proyectoId FK
        Uuid trabajadorId FK
        Date fecha
        Decimal monto
        String observacion
    }
    PlanillaLiquidacion {
        Uuid id PK
        Uuid proyectoId FK
        PeriodicidadPago periodicidad
        Date fechaInicio
        Date fechaFin
        Decimal totalLiquido
        Boolean aprobada
    }
    ContratoDestajo {
        Uuid id PK
        Uuid proyectoId FK
        Uuid itemId FK
        String contratista
        Decimal precioPactado
        Decimal cantidadContratada
        Decimal pctGarantia
        Date fechaInicio
        Date fechaFin
    }
    AvanceDestajo {
        Uuid id PK
        Uuid contratoId FK
        Date fecha
        Decimal cantidadMedida
        Decimal montoRetenidoGarantia
        EstadoSemaforo semaforo
        Boolean garantiaLiberada
    }
    CertificadoAvance {
        Uuid id PK
        Uuid proyectoId FK
        Int numeroCorrelativo
        Date fechaCorte
        Decimal montoPeriodo
        Decimal porcentajeAcumulado
    }
    AvanceItem {
        Uuid id PK
        Uuid itemId FK
        Uuid certificadoId FK
        Date fecha
        Decimal cantidadEjecutada
        Decimal montoEjecutado
    }
    EvidenciaFotografica {
        Uuid id PK
        Uuid avanceItemId FK
        String cloudinaryUrl
        String descripcion
        Boolean visibleCliente
        DateTime tomadaEn
    }
    ActaRecepcion {
        Uuid id PK
        Uuid proyectoId FK
        TipoRecepcion tipo
        Date fechaActa
        Int diasGarantia
        Json observaciones
    }
    LiquidacionFinal {
        Uuid id PK
        Uuid proyectoId FK
        Decimal montoContratado
        Decimal montoAdicionales
        Decimal montoEjecutado
        Decimal saldoFinal
        DateTime aprobadaEn
    }
    EnlaceCliente {
        Uuid id PK
        Uuid proyectoId FK
        String tokenHash UK
        DateTime expiraEn
        Boolean activo
    }

    Cliente ||--o{ Proyecto : "contrata"
    Usuario ||--o{ ProyectoAsignacion : "accede"
    Proyecto ||--o{ ProyectoAsignacion : "asigna"
    Proyecto ||--o{ PresupuestoVersion : "versiona"
    PresupuestoVersion ||--o{ PresupuestoRubro : "agrupa"
    PresupuestoRubro ||--o{ ItemObra : "contiene"
    ItemObra ||--o{ ComposicionApu : "compone"
    Insumo ||--o{ ComposicionApu : "integra"
    ItemObra ||--o{ PlanillaCorteAcero : "optimiza"
    Proyecto ||--o{ OrdenCambio : "ajusta"
    ItemObra ||--o{ OrdenCambio : "modifica"
    Proyecto ||--o{ ActividadCpm : "programa"
    ItemObra ||--o{ ActividadCpm : "origina"
    ActividadCpm ||--o{ PrecedenciaCpm : "precede"
    ActividadCpm ||--o{ PrecedenciaCpm : "sucede"
    Proyecto ||--o{ KardexSaldo : "custodia"
    Insumo ||--o{ KardexSaldo : "inventaria"
    KardexSaldo ||--o{ MovimientoAlmacen : "registra"
    ItemObra ||--o{ MovimientoAlmacen : "imputa"
    Proyecto ||--o{ AsistenciaJornal : "controla"
    Trabajador ||--o{ AsistenciaJornal : "marca"
    Proyecto ||--o{ AnticipoTrabajador : "adelanta"
    Trabajador ||--o{ AnticipoTrabajador : "recibe"
    Proyecto ||--o{ PlanillaLiquidacion : "liquida"
    Proyecto ||--o{ ContratoDestajo : "subcontrata"
    ItemObra ||--o{ ContratoDestajo : "ejecuta"
    ContratoDestajo ||--o{ AvanceDestajo : "certifica"
    Proyecto ||--o{ CertificadoAvance : "emite"
    CertificadoAvance ||--o{ AvanceItem : "respalda"
    ItemObra ||--o{ AvanceItem : "avanza"
    AvanceItem ||--o{ EvidenciaFotografica : "evidencia"
    Proyecto ||--o{ ActaRecepcion : "recibe"
    Proyecto ||--|| LiquidacionFinal : "cierra"
    Proyecto ||--o{ EnlaceCliente : "comparte"
```

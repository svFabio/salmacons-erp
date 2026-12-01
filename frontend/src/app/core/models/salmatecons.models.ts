export type EstadoObra =
  | 'PLANIFICACION'
  | 'EN_EJECUCION'
  | 'EN_RECEPCION'
  | 'EN_GARANTIA'
  | 'ENTREGADA';

export type TipoInsumo = 'MATERIAL' | 'MANO_OBRA' | 'EQUIPO';
export type EstadoPresupuesto = 'BORRADOR' | 'APROBADA' | 'HISTORICA';
export type TipoPrecedencia = 'FS' | 'SS' | 'FF';
export type TipoMovimiento = 'INGRESO' | 'EGRESO' | 'MERMA' | 'DEVOLUCION' | 'REMANENTE';
export type PeriodicidadPago = 'SEMANAL' | 'QUINCENAL' | 'MENSUAL';
export type SemaforoDestajo = 'VERDE' | 'AMARILLO' | 'ROJO';
export type TipoRecepcion = 'PROVISIONAL' | 'DEFINITIVA';

export interface ClienteDto {
  id: string;
  razonSocial: string;
  nitCi: string;
  telefono?: string | null;
}

export interface ProyectoResumen {
  id: string;
  clienteId: string;
  nombre: string;
  ubicacion: string;
  fechaInicio: string;
  plazoDias: number;
  estado: EstadoObra;
  clienteNombre: string;
  presupuestoVigente: number;
}

export interface InsumoDto {
  id: string;
  codigo: string;
  descripcion: string;
  tipo: TipoInsumo;
  unidad: string;
  precioBase: number;
  stockMinimo: number;
  proveedor?: string | null;
  activo: boolean;
}

export interface ComposiconApuItemDto {
  id: string;
  insumoId: string;
  rendimiento: number;
  factorMerma: number;
  subtotal: number;
  insumo?: {
    id: string;
    codigo: string;
    descripcion: string;
    tipo: TipoInsumo;
    unidad: string;
    precioBase: number;
  };
}

export interface ItemObraMetadata {
  esCimientoCorrido?: boolean;
  filas?: {
    elemento: string;
    veces: number;
    largo: number;
    altoOAncho: number;
    profundidad?: number | null;
    vanos: number;
  }[];
}

export interface ItemObraDto {
  id: string;
  rubroId: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  volumenNeto: number;
  precioUnitario: number;
  rendimientoDiario: number;
  metadata?: ItemObraMetadata;
  composicionesApu?: ComposiconApuItemDto[];
}

export interface PresupuestoRubroDto {
  id: string;
  versionId: string;
  codigo: string;
  nombre: string;
  orden: number;
  items: ItemObraDto[];
}

export interface VersionPresupuestoDto {
  id: string;
  proyectoId: string;
  numeroVersion: number;
  estado: EstadoPresupuesto;
  montoTotal: number;
  rubros: PresupuestoRubroDto[];
}

export interface CorteDiametroResultado {
  diametroMm: number;
  barrasRequeridas: number;
  longitudUtilM: number;
  despunteTotalM: number;
  mermaPct: number;
  patrones: { cortes: number[]; despunteM: number; repeticiones: number }[];
}

export interface ActividadCpmDto {
  id: string;
  proyectoId: string;
  itemId?: string | null;
  nombre: string;
  obrerosAsignados: number;
  duracionDias: number;
  es: number;
  ef: number;
  ls: number;
  lf: number;
  holgura: number;
  esCritica: boolean;
}

export interface PrecedenciaCpmDto {
  predecesoraId: string;
  sucesoraId: string;
  tipo: TipoPrecedencia;
  lagDias: number;
}

export interface CronogramaResumen {
  duracionTotal: number;
  actividades: ActividadCpmDto[];
  precedencias: PrecedenciaCpmDto[];
}

export interface KardexItemView {
  kardexId: string;
  insumoId: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  saldoCantidad: number;
  cppActual: number;
  valorTotal: number;
  stockMinimo: number;
  alertaRop: boolean;
}

export interface ComparativoMaterial {
  insumoId: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  teoricoApu: number;
  realVales: number;
  desvioCantidad: number;
  desvioPct: number;
  estado: 'NORMAL' | 'ALERTA' | 'EXCESO_CRITICO';
}

export interface TrabajadorDto {
  id: string;
  ci: string;
  nombreCompleto: string;
  categoria: string;
  jornalDiario: number;
  activo: boolean;
}

export interface ContratoDestajoView {
  id: string;
  proyectoId: string;
  itemId: string;
  contratista: string;
  precioPactado: number;
  cantidadContratada: number;
  pctGarantia: number;
  fechaInicio: string;
  fechaFin: string;
  avances: {
    id: string;
    fecha: string;
    cantidadMedida: number;
    montoRetenidoGarantia: number;
    semaforo: SemaforoDestajo;
    garantiaLiberada: boolean;
  }[];
}

export interface ResumenObraMultiProyecto {
  id: string;
  nombre: string;
  estado: EstadoObra;
  alertasRop: number;
  contratosEnRojo: number;
  evm: {
    pv: number;
    ev: number;
    ac: number;
    cv: number;
    sv: number;
    cpi: number;
    spi: number;
    estadoGeneral: 'SALUDABLE' | 'ATENCION' | 'CRITICO';
  };
}

export interface PortalClientePublico {
  proyectoNombre: string;
  ubicacion: string;
  estado: EstadoObra;
  avanceGlobalPct: number;
  etapas: { nombre: string; porcentaje: number }[];
  fotos: { url: string; descripcion: string | null; tomadaEn: string }[];
}

export type TipoOperacionOutbox =
  | 'MOVIMIENTO_ALMACEN'
  | 'ASISTENCIA_JORNAL'
  | 'AVANCE_ITEM'
  | 'AVANCE_DESTAJO';

export interface OutboxEntry {
  clientUuid: string;
  tipo: TipoOperacionOutbox;
  detalle: string;
  capturadoEn: string;
  estado: 'PENDIENTE' | 'SINCRONIZADO' | 'CONFLICTO';
  errorDetalle?: string;
  payload: Record<string, unknown>;
}

export interface CascadaCabocoDto {
  costoDirecto: number;
  cargasSociales: number;
  gastosGenerales: number;
  utilidad: number;
  impuestos: number;
  precioUnitarioTotal: number;
}

export interface ExplosionInsumoDto {
  insumoId: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidadTotal: number;
  montoEstimado: number;
}

export interface OrdenCambioDto {
  id: string;
  proyectoId: string;
  itemId?: string | null;
  codigo: string;
  descripcion: string;
  montoAdicional: number;
  aprobada: boolean;
  creadaEn: string;
}

export interface LineaPlanillaDto {
  trabajadorId: string;
  nombreCompleto: string;
  diasTrabajados: number;
  jornalDiario: number;
  ganadoBruto: number;
  anticipos: number;
  liquidoPagable: number;
}

export interface PlanillaResultDto {
  planilla: {
    id: string;
    proyectoId: string;
    periodicidad: PeriodicidadPago;
    fechaInicio: string;
    fechaFin: string;
    totalPagado: number;
  };
  lineas: LineaPlanillaDto[];
}

export interface CertificadoAvanceDto {
  id: string;
  proyectoId: string;
  numeroCertificado: number;
  fechaCorte: string;
  montoPeriodo: number;
  porcentajeAcumulado: number;
}

export interface ObservacionActaItem {
  descripcion: string;
  responsable: string;
  subsanada: boolean;
}

export interface ActaRecepcionDto {
  id: string;
  proyectoId: string;
  tipo: TipoRecepcion;
  fechaActa: string;
  diasGarantia: number;
  observaciones: ObservacionActaItem[];
}

export interface LiquidacionFinalDto {
  id: string;
  proyectoId: string;
  montoContratado: number;
  montoAdicionales: number;
  montoEjecutado: number;
  saldoFinal: number;
  cerradoEn: string;
}


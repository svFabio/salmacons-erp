import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ActaRecepcionDto,
  CascadaCabocoDto,
  CertificadoAvanceDto,
  ClienteDto,
  ComparativoMaterial,
  ContratoDestajoView,
  CorteDiametroResultado,
  CronogramaResumen,
  ExplosionInsumoDto,
  InsumoDto,
  ItemObraDto,
  KardexItemView,
  LiquidacionFinalDto,
  ObservacionActaItem,
  OrdenCambioDto,
  PeriodicidadPago,
  PlanillaResultDto,
  PortalClientePublico,
  PresupuestoRubroDto,
  ProyectoResumen,
  ResumenObraMultiProyecto,
  TipoInsumo,
  TipoMovimiento,
  TipoPrecedencia,
  TipoRecepcion,
  TrabajadorDto,
  VersionPresupuestoDto,
} from '../models/salmatecons.models';
import { User, UserRole } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class SalmateconsApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  // Usuarios & Clientes
  listarUsuarios(): Observable<User[]> {
    return this.http.get<User[]>(`${this.base}/usuarios`);
  }

  crearUsuario(body: {
    email: string;
    password: string;
    nombreCompleto: string;
    rol: UserRole;
    proyectoIds: string[];
  }): Observable<User> {
    return this.http.post<User>(`${this.base}/usuarios`, body);
  }

  listarClientes(): Observable<ClienteDto[]> {
    return this.http.get<ClienteDto[]>(`${this.base}/clientes`);
  }

  crearCliente(body: {
    razonSocial: string;
    nitCi: string;
    telefono?: string;
  }): Observable<ClienteDto> {
    return this.http.post<ClienteDto>(`${this.base}/clientes`, body);
  }

  // Proyectos
  listarProyectos(): Observable<ProyectoResumen[]> {
    return this.http.get<ProyectoResumen[]>(`${this.base}/proyectos`);
  }

  crearProyecto(body: {
    clienteId: string;
    nombre: string;
    ubicacion: string;
    fechaInicio: string;
    plazoDias: number;
  }): Observable<ProyectoResumen> {
    return this.http.post<ProyectoResumen>(`${this.base}/proyectos`, body);
  }

  actualizarEstadoProyecto(
    id: string,
    estado: 'PLANIFICACION' | 'EN_EJECUCION' | 'EN_RECEPCION' | 'EN_GARANTIA' | 'ENTREGADA',
  ): Observable<ProyectoResumen> {
    return this.http.patch<ProyectoResumen>(`${this.base}/proyectos/${id}`, { estado });
  }

  // Insumos
  listarInsumos(tipo?: TipoInsumo): Observable<InsumoDto[]> {
    const query = tipo ? `?tipo=${tipo}` : '';
    return this.http.get<InsumoDto[]>(`${this.base}/insumos${query}`);
  }

  crearInsumo(body: {
    codigo: string;
    descripcion: string;
    tipo: TipoInsumo;
    unidad: string;
    precioBase: number;
    stockMinimo: number;
    proveedor?: string;
  }): Observable<InsumoDto> {
    return this.http.post<InsumoDto>(`${this.base}/insumos`, body);
  }

  actualizarInsumo(
    id: string,
    body: Partial<{
      descripcion: string;
      tipo: TipoInsumo;
      unidad: string;
      precioBase: number;
      stockMinimo: number;
      proveedor?: string;
      activo: boolean;
    }>,
  ): Observable<InsumoDto> {
    return this.http.patch<InsumoDto>(`${this.base}/insumos/${id}`, body);
  }

  eliminarInsumo(id: string): Observable<{ archivado: boolean }> {
    return this.http.delete<{ archivado: boolean }>(`${this.base}/insumos/${id}`);
  }

  importarInsumos(
    filas: {
      codigo: string;
      descripcion: string;
      tipo: TipoInsumo;
      unidad: string;
      precioBase: number;
    }[],
  ): Observable<{ procesados: number; creados: number; actualizados: number }> {
    return this.http.post<{ procesados: number; creados: number; actualizados: number }>(
      `${this.base}/insumos/importar`,
      { filas },
    );
  }

  // Presupuestos
  listarVersionesPresupuesto(proyectoId: string): Observable<VersionPresupuestoDto[]> {
    return this.http.get<VersionPresupuestoDto[]>(
      `${this.base}/presupuestos/proyecto/${proyectoId}/versiones`,
    );
  }

  aprobarVersion(versionId: string): Observable<VersionPresupuestoDto> {
    return this.http.post<VersionPresupuestoDto>(
      `${this.base}/presupuestos/versiones/${versionId}/aprobar`,
      {},
    );
  }

  clonarVersion(versionId: string): Observable<VersionPresupuestoDto> {
    return this.http.post<VersionPresupuestoDto>(
      `${this.base}/presupuestos/versiones/${versionId}/clonar`,
      {},
    );
  }

  explosionInsumos(versionId: string): Observable<ExplosionInsumoDto[]> {
    return this.http.get<ExplosionInsumoDto[]>(
      `${this.base}/presupuestos/versiones/${versionId}/explosion`,
    );
  }

  crearRubro(body: {
    versionId: string;
    codigo: string;
    nombre: string;
    orden: number;
  }): Observable<PresupuestoRubroDto> {
    return this.http.post<PresupuestoRubroDto>(`${this.base}/presupuestos/rubros`, body);
  }

  crearItem(body: {
    rubroId: string;
    codigo: string;
    descripcion: string;
    unidad: string;
    rendimientoDiario?: number;
  }): Observable<ItemObraDto> {
    return this.http.post<ItemObraDto>(`${this.base}/presupuestos/items`, body);
  }

  guardarComputos(
    itemId: string,
    body: {
      esCimientoCorrido: boolean;
      filas: {
        elemento: string;
        veces: number;
        largo: number;
        altoOAncho: number;
        profundidad?: number;
        vanos: number;
      }[];
    },
  ): Observable<ItemObraDto> {
    return this.http.post<ItemObraDto>(
      `${this.base}/presupuestos/items/${itemId}/computos`,
      body,
    );
  }

  guardarApu(
    itemId: string,
    lineas: { insumoId: string; rendimiento: number; factorMerma: number }[],
  ): Observable<{ item: ItemObraDto; cascada: CascadaCabocoDto }> {
    return this.http.post<{ item: ItemObraDto; cascada: CascadaCabocoDto }>(
      `${this.base}/presupuestos/items/${itemId}/apu`,
      { lineas },
    );
  }

  optimizarCortesAcero(
    itemId: string,
    cortes: { diametroMm: number; longitudPiezaM: number; cantidadPiezas: number }[],
  ): Observable<CorteDiametroResultado[]> {
    return this.http.post<CorteDiametroResultado[]>(
      `${this.base}/presupuestos/items/${itemId}/cortes-acero`,
      { cortes },
    );
  }

  registrarOrdenCambio(body: {
    proyectoId: string;
    itemId?: string;
    codigo: string;
    descripcion: string;
    montoAdicional: number;
    aprobada?: boolean;
  }): Observable<OrdenCambioDto> {
    return this.http.post<OrdenCambioDto>(`${this.base}/presupuestos/ordenes-cambio`, body);
  }

  listarOrdenesCambio(proyectoId: string): Observable<OrdenCambioDto[]> {
    return this.http.get<OrdenCambioDto[]>(
      `${this.base}/presupuestos/proyecto/${proyectoId}/ordenes-cambio`,
    );
  }

  // Cronograma CPM
  obtenerCronograma(proyectoId: string): Observable<CronogramaResumen> {
    return this.http.get<CronogramaResumen>(`${this.base}/cronograma/proyecto/${proyectoId}`);
  }

  crearActividadCpm(body: {
    proyectoId: string;
    itemId?: string;
    nombre: string;
    obrerosAsignados: number;
    duracionDias: number;
  }): Observable<CronogramaResumen> {
    return this.http.post<CronogramaResumen>(`${this.base}/cronograma/actividades`, body);
  }

  ajustarCuadrilla(actividadId: string, obrerosAsignados: number): Observable<CronogramaResumen> {
    return this.http.patch<CronogramaResumen>(
      `${this.base}/cronograma/actividades/${actividadId}/cuadrilla`,
      { obrerosAsignados },
    );
  }

  crearPrecedencia(body: {
    predecesoraId: string;
    sucesoraId: string;
    tipo: TipoPrecedencia;
    lagDias: number;
  }): Observable<CronogramaResumen> {
    return this.http.post<CronogramaResumen>(`${this.base}/cronograma/precedencias`, body);
  }

  eliminarPrecedencia(predecesoraId: string, sucesoraId: string): Observable<CronogramaResumen> {
    return this.http.delete<CronogramaResumen>(
      `${this.base}/cronograma/precedencias/${predecesoraId}/${sucesoraId}`,
    );
  }

  // Almacen
  obtenerKardex(proyectoId: string): Observable<KardexItemView[]> {
    return this.http.get<KardexItemView[]>(`${this.base}/almacen/proyecto/${proyectoId}/kardex`);
  }

  registrarMovimiento(body: {
    id: string;
    proyectoId: string;
    insumoId: string;
    itemId?: string;
    tipo: TipoMovimiento;
    cantidad: number;
    costoUnitario?: number;
    nroRemision?: string;
    motivo?: string;
  }): Observable<unknown> {
    return this.http.post(`${this.base}/almacen/movimientos`, body);
  }

  compararPlanificadoVsReal(proyectoId: string): Observable<ComparativoMaterial[]> {
    return this.http.get<ComparativoMaterial[]>(
      `${this.base}/almacen/proyecto/${proyectoId}/planificado-vs-real`,
    );
  }

  // Mano de Obra y Destajo
  listarTrabajadores(): Observable<TrabajadorDto[]> {
    return this.http.get<TrabajadorDto[]>(`${this.base}/personal/trabajadores`);
  }

  crearTrabajador(body: {
    ci: string;
    nombreCompleto: string;
    categoria: string;
    jornalDiario: number;
  }): Observable<TrabajadorDto> {
    return this.http.post<TrabajadorDto>(`${this.base}/personal/trabajadores`, body);
  }

  registrarAsistencias(body: {
    proyectoId: string;
    registros: {
      id: string;
      trabajadorId: string;
      fecha: string;
      fraccion: number;
      observacion?: string;
    }[];
  }): Observable<unknown> {
    return this.http.post(`${this.base}/personal/asistencias`, body);
  }

  registrarAnticipo(body: {
    proyectoId: string;
    trabajadorId: string;
    fecha: string;
    monto: number;
    observacion?: string;
  }): Observable<unknown> {
    return this.http.post(`${this.base}/personal/anticipos`, body);
  }

  generarPlanilla(body: {
    proyectoId: string;
    periodicidad: PeriodicidadPago;
    fechaInicio: string;
    fechaFin: string;
  }): Observable<PlanillaResultDto> {
    return this.http.post<PlanillaResultDto>(`${this.base}/personal/planillas`, body);
  }

  listarContratosDestajo(proyectoId: string): Observable<ContratoDestajoView[]> {
    return this.http.get<ContratoDestajoView[]>(
      `${this.base}/personal/proyecto/${proyectoId}/contratos-destajo`,
    );
  }

  crearContratoDestajo(body: {
    proyectoId: string;
    itemId: string;
    contratista: string;
    precioPactado: number;
    cantidadContratada: number;
    pctGarantia?: number;
    fechaInicio: string;
    fechaFin: string;
  }): Observable<unknown> {
    return this.http.post(`${this.base}/personal/contratos-destajo`, body);
  }

  certificarDestajo(body: {
    id: string;
    contratoId: string;
    fecha: string;
    cantidadMedida: number;
  }): Observable<unknown> {
    return this.http.post(`${this.base}/personal/destajo/certificar`, body);
  }

  liberarGarantia(contratoId: string): Observable<unknown> {
    return this.http.post(`${this.base}/personal/contratos-destajo/${contratoId}/liberar-garantia`, {});
  }

  // Avance y Cierre
  registrarAvanceItem(body: {
    id: string;
    itemId: string;
    fecha: string;
    cantidadEjecutada: number;
    fotos?: {
      id: string;
      cloudinaryUrl: string;
      descripcion?: string;
      visibleCliente: boolean;
    }[];
  }): Observable<unknown> {
    return this.http.post(`${this.base}/avance-cierre/avances`, body);
  }

  emitirCertificado(proyectoId: string, fechaCorte: string): Observable<CertificadoAvanceDto> {
    return this.http.post<CertificadoAvanceDto>(`${this.base}/avance-cierre/certificados`, {
      proyectoId,
      fechaCorte,
    });
  }

  registrarActa(body: {
    proyectoId: string;
    tipo: TipoRecepcion;
    fechaActa: string;
    diasGarantia?: number;
    observaciones: ObservacionActaItem[];
  }): Observable<ActaRecepcionDto> {
    return this.http.post<ActaRecepcionDto>(`${this.base}/avance-cierre/actas`, body);
  }

  generarLiquidacionFinal(proyectoId: string): Observable<LiquidacionFinalDto> {
    return this.http.post<LiquidacionFinalDto>(
      `${this.base}/avance-cierre/proyecto/${proyectoId}/liquidacion-final`,
      {},
    );
  }

  // Gerencia & Portal Cliente
  panelMultiProyecto(historicas = false): Observable<ResumenObraMultiProyecto[]> {
    const query = historicas ? '?historicas=true' : '';
    return this.http.get<ResumenObraMultiProyecto[]>(
      `${this.base}/gerencia/multi-proyecto${query}`,
    );
  }

  generarEnlaceCliente(
    proyectoId: string,
    diasVigencia: number,
  ): Observable<{ token: string; expiraEn: string | null }> {
    return this.http.post<{ token: string; expiraEn: string | null }>(
      `${this.base}/gerencia/portal-enlaces`,
      { proyectoId, diasVigencia },
    );
  }

  revocarEnlaceCliente(proyectoId: string): Observable<{ revocado: boolean }> {
    return this.http.delete<{ revocado: boolean }>(
      `${this.base}/gerencia/portal-enlaces/${proyectoId}`,
    );
  }

  obtenerPortalPublico(token: string): Observable<PortalClientePublico> {
    return this.http.get<PortalClientePublico>(`${this.base}/portal/${token}`);
  }
}

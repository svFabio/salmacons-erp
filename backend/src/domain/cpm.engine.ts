import { Prisma } from '@prisma/client';
import { AppError } from '../common/errors/app.error';

export const MIN_DURACION_DIAS = 1;
export const MIN_OBREROS_CUADRILLA = 1;

export type TipoPrecedenciaCpm = 'FS' | 'SS' | 'FF';

export interface ActividadCpmInput {
  id: string;
  duracionDias: number;
}

export interface PrecedenciaCpmInput {
  predecesoraId: string;
  sucesoraId: string;
  tipo: TipoPrecedenciaCpm;
  lagDias: number;
}

export interface ActividadCpmCalculada {
  id: string;
  duracionDias: number;
  es: number;
  ef: number;
  ls: number;
  lf: number;
  holgura: number;
  esCritica: boolean;
}

export interface ResultadoCpm {
  duracionTotal: number;
  actividades: ActividadCpmCalculada[];
}

/** Calcula duración en días enteros en base a volumen, rendimiento por obrero y dotación. */
export function calcularDuracionPorCuadrilla(
  volumenNeto: number | Prisma.Decimal,
  rendimientoDiarioPorObrero: number | Prisma.Decimal,
  obrerosAsignados: number,
): number {
  const volDec = new Prisma.Decimal(volumenNeto);
  const rendDec = new Prisma.Decimal(rendimientoDiarioPorObrero);
  if (
    volDec.lt(0) ||
    rendDec.lte(0) ||
    obrerosAsignados < MIN_OBREROS_CUADRILLA
  ) {
    throw new AppError(
      'Parámetros de cuadrilla inválidos para cálculo de duración',
      400,
      'CPM_CUADRILLA_INVALIDA',
    );
  }
  if (volDec.eq(0)) {
    return 0;
  }
  return volDec.div(rendDec.mul(obrerosAsignados)).ceil().toNumber();
}

/** Recalcula la duración mínima entera al modificar el tamaño de la cuadrilla sin partida vinculada. */
export function calcularDuracionProporcionalObreros(
  duracionActualDias: number,
  obrerosActuales: number,
  obrerosNuevos: number,
): number {
  if (
    obrerosNuevos < MIN_OBREROS_CUADRILLA ||
    obrerosActuales < MIN_OBREROS_CUADRILLA
  ) {
    throw new AppError(
      'La cantidad de obreros debe ser al menos uno',
      400,
      'CPM_CUADRILLA_INVALIDA',
    );
  }
  return Math.max(
    MIN_DURACION_DIAS,
    Math.ceil((duracionActualDias * obrerosActuales) / obrerosNuevos),
  );
}

function calcularEsDesdePredecesora(
  pred: { es: number; ef: number },
  duracionSucesora: number,
  edge: PrecedenciaCpmInput,
): number {
  if (edge.tipo === 'FS') {
    return pred.ef + edge.lagDias;
  }
  if (edge.tipo === 'SS') {
    return pred.es + edge.lagDias;
  }
  return pred.ef + edge.lagDias - duracionSucesora;
}

function calcularLfHaciaPredecesora(
  suc: { ls: number; lf: number },
  duracionPredecesora: number,
  edge: PrecedenciaCpmInput,
): number {
  if (edge.tipo === 'FS') {
    return suc.ls - edge.lagDias;
  }
  if (edge.tipo === 'SS') {
    return suc.ls - edge.lagDias + duracionPredecesora;
  }
  return suc.lf - edge.lagDias;
}

/** Ejecuta ordenamiento topológico (validando aciclicidad) y pasadas Forward/Backward CPM. */
export function calcularRutaCriticaCpm(
  actividades: ActividadCpmInput[],
  precedencias: PrecedenciaCpmInput[],
): ResultadoCpm {
  const mapaAct = new Map<string, ActividadCpmInput>();
  const inDegree = new Map<string, number>();
  const salientes = new Map<string, PrecedenciaCpmInput[]>();
  const entrantes = new Map<string, PrecedenciaCpmInput[]>();

  for (const act of actividades) {
    mapaAct.set(act.id, act);
    inDegree.set(act.id, 0);
    salientes.set(act.id, []);
    entrantes.set(act.id, []);
  }

  for (const edge of precedencias) {
    if (edge.predecesoraId === edge.sucesoraId) {
      throw new AppError(
        'Una actividad no puede depender de sí misma',
        400,
        'CPM_AUTOCICLO',
      );
    }
    if (!mapaAct.has(edge.predecesoraId) || !mapaAct.has(edge.sucesoraId)) {
      throw new AppError(
        'Referencia a actividad inexistente en precedencia',
        400,
        'CPM_ACTIVIDAD_INEXISTENTE',
      );
    }
    salientes.get(edge.predecesoraId)?.push(edge);
    entrantes.get(edge.sucesoraId)?.push(edge);
    inDegree.set(edge.sucesoraId, (inDegree.get(edge.sucesoraId) ?? 0) + 1);
  }

  const cola: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) {
      cola.push(id);
    }
  }

  const ordenTopologico: string[] = [];
  while (cola.length > 0) {
    const actual = cola.shift() as string;
    ordenTopologico.push(actual);
    for (const edge of salientes.get(actual) ?? []) {
      const nuevoDeg = (inDegree.get(edge.sucesoraId) ?? 0) - 1;
      inDegree.set(edge.sucesoraId, nuevoDeg);
      if (nuevoDeg === 0) {
        cola.push(edge.sucesoraId);
      }
    }
  }

  if (ordenTopologico.length !== actividades.length) {
    throw new AppError(
      'Dependencia circular detectada: revise la secuencia del cronograma',
      400,
      'CPM_CICLO_DETECTADO',
    );
  }

  const tiempos = new Map<
    string,
    { es: number; ef: number; ls: number; lf: number }
  >();

  for (const id of ordenTopologico) {
    const act = mapaAct.get(id) as ActividadCpmInput;
    let es = 0;
    for (const edge of entrantes.get(id) ?? []) {
      const predT = tiempos.get(edge.predecesoraId);
      if (predT) {
        es = Math.max(
          es,
          calcularEsDesdePredecesora(predT, act.duracionDias, edge),
        );
      }
    }
    tiempos.set(id, { es, ef: es + act.duracionDias, ls: 0, lf: 0 });
  }

  let duracionTotal = 0;
  for (const t of tiempos.values()) {
    duracionTotal = Math.max(duracionTotal, t.ef);
  }

  for (let i = ordenTopologico.length - 1; i >= 0; i -= 1) {
    const id = ordenTopologico[i];
    const act = mapaAct.get(id) as ActividadCpmInput;
    const actualT = tiempos.get(id)!;
    const edgesSalientes = salientes.get(id) ?? [];

    let lf = duracionTotal;
    if (edgesSalientes.length > 0) {
      lf = Math.min(
        ...edgesSalientes.map((edge) => {
          const sucT = tiempos.get(edge.sucesoraId)!;
          return calcularLfHaciaPredecesora(sucT, act.duracionDias, edge);
        }),
      );
    }
    actualT.lf = lf;
    actualT.ls = lf - act.duracionDias;
  }

  const calculadas: ActividadCpmCalculada[] = actividades.map((act) => {
    const t = tiempos.get(act.id)!;
    const holgura = t.ls - t.es;
    return {
      id: act.id,
      duracionDias: act.duracionDias,
      es: t.es,
      ef: t.ef,
      ls: t.ls,
      lf: t.lf,
      holgura,
      esCritica: holgura === 0,
    };
  });

  return { duracionTotal, actividades: calculadas };
}

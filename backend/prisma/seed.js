const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const prisma = new PrismaClient();

async function main() {
  console.log('Poblando base de datos con datos de Cochabamba / Arbieto (SALMATECONS)...');

  const passwordHash = await bcrypt.hash('Salma2026!', 10);

  // 1. Usuarios operativos
  const gerente = await prisma.usuario.upsert({
    where: { email: 'gerente@salmatecons.bo' },
    update: { passwordHash, activo: true, intentosFallidos: 0, bloqueadoHasta: null },
    create: {
      email: 'gerente@salmatecons.bo',
      passwordHash,
      nombreCompleto: 'Ing. Roberto Arze Balderrama',
      rol: 'GERENTE',
      activo: true,
    },
  });

  const capataz = await prisma.usuario.upsert({
    where: { email: 'capataz.arbieto@salmatecons.bo' },
    update: { passwordHash, activo: true, intentosFallidos: 0, bloqueadoHasta: null },
    create: {
      email: 'capataz.arbieto@salmatecons.bo',
      passwordHash,
      nombreCompleto: 'Donato Quispe Mamani',
      rol: 'CAPATAZ',
      activo: true,
    },
  });

  const almacenero = await prisma.usuario.upsert({
    where: { email: 'almacenero.cbba@salmatecons.bo' },
    update: { passwordHash, activo: true, intentosFallidos: 0, bloqueadoHasta: null },
    create: {
      email: 'almacenero.cbba@salmatecons.bo',
      passwordHash,
      nombreCompleto: 'Marco Antonio Flores Condori',
      rol: 'ALMACENERO',
      activo: true,
    },
  });

  // 2. Clientes de Cochabamba / Valle Alto
  const cliArbieto = await prisma.cliente.upsert({
    where: { nitCi: '1020304021' },
    update: {},
    create: {
      razonSocial: 'Gobierno Autónomo Municipal de Arbieto',
      nitCi: '1020304021',
      telefono: '4-4590123',
    },
  });

  const cliValleAlto = await prisma.cliente.upsert({
    where: { nitCi: '3145890014' },
    update: {},
    create: {
      razonSocial: 'Constructora e Inversiones Valle Alto S.R.L.',
      nitCi: '3145890014',
      telefono: '4-4287410',
    },
  });

  const cliPunata = await prisma.cliente.upsert({
    where: { nitCi: '2048912018' },
    update: {},
    create: {
      razonSocial: 'Cooperativa Agrícola San Isidro de Punata',
      nitCi: '2048912018',
      telefono: '4-4571190',
    },
  });

  // Limpiar proyectos demo previos si existieran para re-ejecución idempotente
  const nombresDemo = [
    'Unidad Educativa Santa Rosa de Arbieto',
    'Centro de Salud Integral Tarata - Valle Alto',
    'Pavimentado Plaza Principal de Tolata',
  ];
  const prevProys = await prisma.proyecto.findMany({
    where: { nombre: { in: nombresDemo } },
    select: { id: true },
  });
  if (prevProys.length > 0) {
    const prevIds = prevProys.map((p) => p.id);
    await prisma.movimientoAlmacen.deleteMany({
      where: { OR: [{ proyectoOrigenId: { in: prevIds } }, { kardex: { proyectoId: { in: prevIds } } }] },
    });
    await prisma.avanceItem.deleteMany({
      where: { item: { rubro: { version: { proyectoId: { in: prevIds } } } } },
    });
    await prisma.kardexSaldo.deleteMany({ where: { proyectoId: { in: prevIds } } });
    await prisma.proyecto.deleteMany({ where: { id: { in: prevIds } } });
  }

  // 3. Catálogo de Insumos bolivianos (Cochabamba)
  const insumosData = [
    { codigo: 'CEM-01', descripcion: 'Cemento Portland COBOCE IP-30 (50 kg)', tipo: 'MATERIAL', unidad: 'BLS', precioBase: 62.5, stockMinimo: 40, proveedor: 'COBOCE Cemento - Irpa Irpa' },
    { codigo: 'ACE-06', descripcion: 'Fierro Corrugado Ø 6mm x 12m', tipo: 'MATERIAL', unidad: 'BAR', precioBase: 22.0, stockMinimo: 50, proveedor: 'Importadora Campero S.R.L.' },
    { codigo: 'ACE-08', descripcion: 'Fierro Corrugado Ø 8mm x 12m', tipo: 'MATERIAL', unidad: 'BAR', precioBase: 38.5, stockMinimo: 40, proveedor: 'Importadora Campero S.R.L.' },
    { codigo: 'ACE-10', descripcion: 'Fierro Corrugado Ø 10mm x 12m', tipo: 'MATERIAL', unidad: 'BAR', precioBase: 56.0, stockMinimo: 30, proveedor: 'Importadora Campero S.R.L.' },
    { codigo: 'ACE-12', descripcion: 'Fierro Corrugado Ø 12mm x 12m', tipo: 'MATERIAL', unidad: 'BAR', precioBase: 78.0, stockMinimo: 30, proveedor: 'Importadora Campero S.R.L.' },
    { codigo: 'ACE-16', descripcion: 'Fierro Corrugado Ø 16mm x 12m', tipo: 'MATERIAL', unidad: 'BAR', precioBase: 138.0, stockMinimo: 20, proveedor: 'Importadora Campero S.R.L.' },
    { codigo: 'PVC-04', descripcion: 'Tubo PVC Desagüe 4" x 6m (Tigre)', tipo: 'MATERIAL', unidad: 'PZA', precioBase: 95.0, stockMinimo: 15, proveedor: 'Plastiforte Cochabamba' },
    { codigo: 'PER-100', descripcion: 'Perfil Costanera 100x50x2mm x 6m', tipo: 'MATERIAL', unidad: 'PZA', precioBase: 185.0, stockMinimo: 12, proveedor: 'Aceros Bolivia Sacaba' },
    { codigo: 'ARE-01', descripcion: 'Arena Lavada de Río Rocha', tipo: 'MATERIAL', unidad: 'M3', precioBase: 135.0, stockMinimo: 12, proveedor: 'Áridos Sacaba' },
    { codigo: 'GRA-01', descripcion: 'Grava Triturada 3/4"', tipo: 'MATERIAL', unidad: 'M3', precioBase: 145.0, stockMinimo: 12, proveedor: 'Áridos Sacaba' },
    { codigo: 'LAD-06', descripcion: 'Ladrillo Gambote 6 Huecos', tipo: 'MATERIAL', unidad: 'PZA', precioBase: 1.15, stockMinimo: 1000, proveedor: 'Cerámica Cliza' },
    { codigo: 'EST-01', descripcion: 'Estuco Fino Blanco (20 kg)', tipo: 'MATERIAL', unidad: 'BLS', precioBase: 18.5, stockMinimo: 50, proveedor: 'Yesera Valle Alto' },
    { codigo: 'CER-01', descripcion: 'Cerámica Piso Alto Tráfico 45x45', tipo: 'MATERIAL', unidad: 'M2', precioBase: 68.0, stockMinimo: 40, proveedor: 'Cerámica Gladymar' },
    { codigo: 'ALA-01', descripcion: 'Alambre de Amarre N° 16', tipo: 'MATERIAL', unidad: 'KG', precioBase: 16.0, stockMinimo: 20, proveedor: 'Ferretería Quillacollo' },
    { codigo: 'MO-ALB', descripcion: 'Albañil de Primera', tipo: 'MANO_OBRA', unidad: 'HR', precioBase: 28.0, stockMinimo: 0, proveedor: null },
    { codigo: 'MO-AYU', descripcion: 'Ayudante de Obra', tipo: 'MANO_OBRA', unidad: 'HR', precioBase: 18.0, stockMinimo: 0, proveedor: null },
    { codigo: 'MO-ENC', descripcion: 'Encofrador / Fierrero', tipo: 'MANO_OBRA', unidad: 'HR', precioBase: 30.0, stockMinimo: 0, proveedor: null },
    { codigo: 'EQ-MEZ', descripcion: 'Mezcladora de Hormigón 320L', tipo: 'EQUIPO', unidad: 'HR', precioBase: 45.0, stockMinimo: 0, proveedor: 'Maquinaria Cbba' },
    { codigo: 'EQ-VIB', descripcion: 'Vibradora de Concreto', tipo: 'EQUIPO', unidad: 'HR', precioBase: 25.0, stockMinimo: 0, proveedor: 'Maquinaria Cbba' },
  ];

  const insumoMap = {};
  for (const ins of insumosData) {
    const saved = await prisma.insumo.upsert({
      where: { codigo: ins.codigo },
      update: {
        descripcion: ins.descripcion,
        tipo: ins.tipo,
        unidad: ins.unidad,
        precioBase: ins.precioBase,
        stockMinimo: ins.stockMinimo,
        proveedor: ins.proveedor,
        activo: true,
      },
      create: ins,
    });
    insumoMap[ins.codigo] = saved;
  }

  const hoy = new Date();
  const diasAtras = (d) => new Date(hoy.getTime() - d * 86_400_000);
  const diasAdelante = (d) => new Date(hoy.getTime() + d * 86_400_000);

  // 4. Proyectos en Cochabamba (Arbieto, Tarata, Tolata)
  const obraArbieto = await prisma.proyecto.create({
    data: {
      clienteId: cliArbieto.id,
      nombre: 'Unidad Educativa Santa Rosa de Arbieto',
      ubicacion: 'Comunidad Santa Rosa, Arbieto, Cochabamba',
      fechaInicio: diasAtras(42),
      plazoDias: 180,
      estado: 'EN_EJECUCION',
    },
  });

  const obraTarata = await prisma.proyecto.create({
    data: {
      clienteId: cliValleAlto.id,
      nombre: 'Centro de Salud Integral Tarata - Valle Alto',
      ubicacion: 'Av. Libertador Bolívar s/n, Tarata, Cochabamba',
      fechaInicio: diasAtras(18),
      plazoDias: 150,
      estado: 'EN_EJECUCION',
    },
  });

  const obraTolata = await prisma.proyecto.create({
    data: {
      clienteId: cliPunata.id,
      nombre: 'Pavimentado Plaza Principal de Tolata',
      ubicacion: 'Plaza 14 de Septiembre, Tolata, Cochabamba',
      fechaInicio: diasAtras(120),
      plazoDias: 90,
      estado: 'ENTREGADA',
    },
  });

  // Asignaciones de campo (Capataz y Almacenero)
  await prisma.proyectoAsignacion.createMany({
    data: [
      { usuarioId: capataz.id, proyectoId: obraArbieto.id },
      { usuarioId: capataz.id, proyectoId: obraTarata.id },
      { usuarioId: almacenero.id, proyectoId: obraArbieto.id },
      { usuarioId: almacenero.id, proyectoId: obraTarata.id },
      { usuarioId: almacenero.id, proyectoId: obraTolata.id },
    ],
    skipDuplicates: true,
  });

  // 5. Presupuestos de Obra 1 (v1 APROBADA + v2 BORRADOR para editar en vivo)
  const verAprobada = await prisma.presupuestoVersion.create({
    data: {
      proyectoId: obraArbieto.id,
      numeroVersion: 1,
      estado: 'APROBADA',
      montoTotal: 277759.2,
    },
  });

  const rubroOG = await prisma.presupuestoRubro.create({
    data: { versionId: verAprobada.id, codigo: '01', nombre: 'Obra Gruesa', orden: 1 },
  });
  const rubroOF = await prisma.presupuestoRubro.create({
    data: { versionId: verAprobada.id, codigo: '02', nombre: 'Obra Fina y Acabados', orden: 2 },
  });

  const itExc = await prisma.itemObra.create({
    data: {
      rubroId: rubroOG.id,
      codigo: '01.01',
      descripcion: 'Excavación Manual para Cimientos',
      unidad: 'M3',
      volumenNeto: 85,
      precioUnitario: 92.4,
      rendimientoDiario: 12,
      metadata: {
        esCimientoCorrido: false,
        filas: [
          { elemento: 'Ejes Longitudinales A-B-C', veces: 3, largo: 24, altoOAncho: 0.6, profundidad: 1.0, vanos: 0 },
          { elemento: 'Ejes Transversales 1-4', veces: 4, largo: 12, altoOAncho: 0.6, profundidad: 1.45, vanos: 0 },
        ],
      },
    },
  });
  const itCim = await prisma.itemObra.create({
    data: {
      rubroId: rubroOG.id,
      codigo: '01.02',
      descripcion: 'Cimiento Corrido de Hormigón Ciclópeo H°C°',
      unidad: 'M3',
      volumenNeto: 62.4,
      precioUnitario: 580.5,
      rendimientoDiario: 8,
      metadata: {
        esCimientoCorrido: true,
        filas: [
          { elemento: 'Ejes A-B-C Bloque Aulas', veces: 3, largo: 24, altoOAncho: 0.5, profundidad: 0.8, vanos: 0 },
          { elemento: 'Ejes Transversales 1-4', veces: 4, largo: 12, altoOAncho: 0.5, profundidad: 1.4, vanos: 0 },
        ],
      },
    },
  });
  const itCol = await prisma.itemObra.create({
    data: {
      rubroId: rubroOG.id,
      codigo: '01.03',
      descripcion: 'Columnas y Vigas de Hormigón Armado H-21',
      unidad: 'M3',
      volumenNeto: 38.5,
      precioUnitario: 2450,
      rendimientoDiario: 3.5,
      metadata: {
        esCimientoCorrido: false,
        filas: [
          { elemento: 'Columnas C1 (0.30x0.30)', veces: 18, largo: 3.6, altoOAncho: 0.3, profundidad: 0.3, vanos: 0 },
          { elemento: 'Vigas Cadena V1 (0.25x0.40)', veces: 1, largo: 326.6, altoOAncho: 0.25, profundidad: 0.4, vanos: 0 },
        ],
      },
    },
  });
  const itMur = await prisma.itemObra.create({
    data: {
      rubroId: rubroOG.id,
      codigo: '01.04',
      descripcion: 'Muro de Ladrillo Gambote 6 Huecos',
      unidad: 'M2',
      volumenNeto: 420,
      precioUnitario: 165,
      rendimientoDiario: 24,
      metadata: {
        esCimientoCorrido: false,
        filas: [
          { elemento: 'Fachada Norte y Sur (con vanos ventana)', veces: 2, largo: 28, altoOAncho: 3.2, profundidad: null, vanos: 24.4 },
          { elemento: 'Divisiones Internas Aulas', veces: 6, largo: 14, altoOAncho: 3.2, profundidad: null, vanos: 14.0 },
        ],
      },
    },
  });
  const itRev = await prisma.itemObra.create({
    data: {
      rubroId: rubroOF.id,
      codigo: '02.01',
      descripcion: 'Revoque Interior con Estuco',
      unidad: 'M2',
      volumenNeto: 680,
      precioUnitario: 68,
      rendimientoDiario: 35,
    },
  });
  const itPiso = await prisma.itemObra.create({
    data: {
      rubroId: rubroOF.id,
      codigo: '02.02',
      descripcion: 'Piso Cerámico de Alto Tráfico',
      unidad: 'M2',
      volumenNeto: 310,
      precioUnitario: 142,
      rendimientoDiario: 20,
    },
  });

  // Composición APU real para ítems clave (alimenta Explosión Global y Planificado vs Real)
  await prisma.composicionApu.createMany({
    data: [
      // Cimiento H°C°
      { itemId: itCim.id, insumoId: insumoMap['CEM-01'].id, rendimiento: 3.2, factorMerma: 0.05, subtotal: 210 },
      { itemId: itCim.id, insumoId: insumoMap['ARE-01'].id, rendimiento: 0.35, factorMerma: 0.05, subtotal: 49.61 },
      { itemId: itCim.id, insumoId: insumoMap['GRA-01'].id, rendimiento: 0.45, factorMerma: 0.05, subtotal: 68.51 },
      { itemId: itCim.id, insumoId: insumoMap['MO-ALB'].id, rendimiento: 3.5, factorMerma: 0, subtotal: 98 },
      { itemId: itCim.id, insumoId: insumoMap['MO-AYU'].id, rendimiento: 4.5, factorMerma: 0, subtotal: 81 },
      // Columnas H-21
      { itemId: itCol.id, insumoId: insumoMap['CEM-01'].id, rendimiento: 7.0, factorMerma: 0.05, subtotal: 459.38 },
      { itemId: itCol.id, insumoId: insumoMap['ACE-12'].id, rendimiento: 6.5, factorMerma: 0.08, subtotal: 547.56 },
      { itemId: itCol.id, insumoId: insumoMap['ACE-08'].id, rendimiento: 4.0, factorMerma: 0.05, subtotal: 161.7 },
      { itemId: itCol.id, insumoId: insumoMap['ARE-01'].id, rendimiento: 0.55, factorMerma: 0.05, subtotal: 77.96 },
      { itemId: itCol.id, insumoId: insumoMap['GRA-01'].id, rendimiento: 0.85, factorMerma: 0.05, subtotal: 129.41 },
      { itemId: itCol.id, insumoId: insumoMap['ALA-01'].id, rendimiento: 1.5, factorMerma: 0.05, subtotal: 25.2 },
      { itemId: itCol.id, insumoId: insumoMap['MO-ENC'].id, rendimiento: 10, factorMerma: 0, subtotal: 300 },
      { itemId: itCol.id, insumoId: insumoMap['EQ-MEZ'].id, rendimiento: 1.5, factorMerma: 0, subtotal: 67.5 },
      // Muro ladrillo
      { itemId: itMur.id, insumoId: insumoMap['LAD-06'].id, rendimiento: 45, factorMerma: 0.05, subtotal: 54.34 },
      { itemId: itMur.id, insumoId: insumoMap['CEM-01'].id, rendimiento: 0.25, factorMerma: 0.05, subtotal: 16.41 },
      { itemId: itMur.id, insumoId: insumoMap['ARE-01'].id, rendimiento: 0.03, factorMerma: 0.05, subtotal: 4.25 },
      { itemId: itMur.id, insumoId: insumoMap['MO-ALB'].id, rendimiento: 1.4, factorMerma: 0, subtotal: 39.2 },
    ],
  });

  // Versión 2 BORRADOR en Arbieto para poder editar rubros/cómputos en vivo durante la demo
  const verBorrador = await prisma.presupuestoVersion.create({
    data: { proyectoId: obraArbieto.id, numeroVersion: 2, estado: 'BORRADOR', montoTotal: 45000 },
  });
  const rubroDraft = await prisma.presupuestoRubro.create({
    data: { versionId: verBorrador.id, codigo: '01', nombre: 'Obra Gruesa (Replanteo v2)', orden: 1 },
  });
  await prisma.itemObra.create({
    data: {
      rubroId: rubroDraft.id,
      codigo: '01.01',
      descripcion: 'Muro Perimetral Sector Norte Arbieto',
      unidad: 'M2',
      volumenNeto: 180,
      precioUnitario: 250,
      rendimientoDiario: 15,
    },
  });

  // Orden de cambio aprobada en Arbieto
  await prisma.ordenCambio.create({
    data: {
      proyectoId: obraArbieto.id,
      codigo: 'OC-01',
      descripcion: 'Ampliación muro perimetral sector norte (Colindancia Arbieto)',
      montoAdicional: 24500,
      aprobada: true,
    },
  });

  // Presupuestos base para Tarata y Tolata
  const verTarata = await prisma.presupuestoVersion.create({
    data: { proyectoId: obraTarata.id, numeroVersion: 1, estado: 'APROBADA', montoTotal: 194500 },
  });
  const rTar = await prisma.presupuestoRubro.create({
    data: { versionId: verTarata.id, codigo: '01', nombre: 'Estructura y Cerramientos', orden: 1 },
  });
  const itTar = await prisma.itemObra.create({
    data: {
      rubroId: rTar.id,
      codigo: '01.01',
      descripcion: 'Losa Alivianada Planta Baja Centro Salud Tarata',
      unidad: 'M2',
      volumenNeto: 320,
      precioUnitario: 607.81,
      rendimientoDiario: 18,
    },
  });

  const verTol = await prisma.presupuestoVersion.create({
    data: { proyectoId: obraTolata.id, numeroVersion: 1, estado: 'APROBADA', montoTotal: 112000 },
  });
  const rTol = await prisma.presupuestoRubro.create({
    data: { versionId: verTol.id, codigo: '01', nombre: 'Pavimentación Rígida', orden: 1 },
  });
  await prisma.itemObra.create({
    data: {
      rubroId: rTol.id,
      codigo: '01.01',
      descripcion: 'Losa de Pavimento Rígido e=18cm Plaza Tolata',
      unidad: 'M2',
      volumenNeto: 560,
      precioUnitario: 200,
      rendimientoDiario: 35,
      metadata: {
        esCimientoCorrido: false,
        filas: [
          { elemento: 'Vías Perimetrales Plaza 14 de Septiembre', veces: 4, largo: 35, altoOAncho: 4.0, profundidad: null, vanos: 0 },
        ],
      },
    },
  });

  // 6. Cronograma CPM en Obra Arbieto (6 actividades con ruta crítica clara)
  const actA = await prisma.actividadCpm.create({
    data: { proyectoId: obraArbieto.id, itemId: itExc.id, nombre: 'Excavación y Replanteo Sector Aulas', obrerosAsignados: 6, duracionDias: 6, es: 0, ef: 6, ls: 0, lf: 6, holgura: 0 },
  });
  const actB = await prisma.actividadCpm.create({
    data: { proyectoId: obraArbieto.id, itemId: itCim.id, nombre: 'Vaciado Cimiento Corrido H°C°', obrerosAsignados: 6, duracionDias: 8, es: 6, ef: 14, ls: 6, lf: 14, holgura: 0 },
  });
  const actC = await prisma.actividadCpm.create({
    data: { proyectoId: obraArbieto.id, itemId: itCol.id, nombre: 'Armado y Vaciado Columnas H-21', obrerosAsignados: 8, duracionDias: 12, es: 14, ef: 26, ls: 14, lf: 26, holgura: 0 },
  });
  const actD = await prisma.actividadCpm.create({
    data: { proyectoId: obraArbieto.id, itemId: itMur.id, nombre: 'Levantamiento Muros Ladrillo 6H', obrerosAsignados: 6, duracionDias: 10, es: 28, ef: 38, ls: 28, lf: 38, holgura: 0 },
  });
  const actE = await prisma.actividadCpm.create({
    data: { proyectoId: obraArbieto.id, nombre: 'Acometida y Ductos Eléctricos', obrerosAsignados: 2, duracionDias: 5, es: 14, ef: 19, ls: 23, lf: 28, holgura: 9 },
  });
  const actF = await prisma.actividadCpm.create({
    data: { proyectoId: obraArbieto.id, itemId: itRev.id, nombre: 'Revoque Interior Estuco y Acabados', obrerosAsignados: 6, duracionDias: 9, es: 38, ef: 47, ls: 38, lf: 47, holgura: 0 },
  });

  await prisma.precedenciaCpm.createMany({
    data: [
      { predecesoraId: actA.id, sucesoraId: actB.id, tipo: 'FS', lagDias: 0 },
      { predecesoraId: actB.id, sucesoraId: actC.id, tipo: 'FS', lagDias: 0 },
      { predecesoraId: actC.id, sucesoraId: actD.id, tipo: 'FS', lagDias: 2 }, // Fraguado 48h
      { predecesoraId: actB.id, sucesoraId: actE.id, tipo: 'FS', lagDias: 0 },
      { predecesoraId: actD.id, sucesoraId: actF.id, tipo: 'FS', lagDias: 0 },
      { predecesoraId: actE.id, sucesoraId: actF.id, tipo: 'FS', lagDias: 0 },
    ],
  });

  // 7. Almacén / Kardex CPP y Movimientos en Arbieto y Tolata (ENTREGADA)
  const kCem = await prisma.kardexSaldo.create({
    data: { proyectoId: obraArbieto.id, insumoId: insumoMap['CEM-01'].id, saldoCantidad: 185, cppActual: 62.5 },
  });
  const kAce = await prisma.kardexSaldo.create({
    data: { proyectoId: obraArbieto.id, insumoId: insumoMap['ACE-12'].id, saldoCantidad: 18, cppActual: 78.0 }, // < stockMinimo 30 -> alerta ROP!
  });
  const kAre = await prisma.kardexSaldo.create({
    data: { proyectoId: obraArbieto.id, insumoId: insumoMap['ARE-01'].id, saldoCantidad: 24, cppActual: 135.0 },
  });
  const kLad = await prisma.kardexSaldo.create({
    data: { proyectoId: obraArbieto.id, insumoId: insumoMap['LAD-06'].id, saldoCantidad: 4200, cppActual: 1.15 },
  });

  await prisma.movimientoAlmacen.createMany({
    data: [
      { id: crypto.randomUUID(), kardexId: kCem.id, tipo: 'INGRESO', cantidad: 450, costoUnitario: 62.5, nroRemision: 'FAC-COBOCE-8821', motivo: 'Compra inicial Cemento COBOCE IP-30', registradoEn: diasAtras(25) },
      { id: crypto.randomUUID(), kardexId: kCem.id, itemId: itCim.id, tipo: 'EGRESO', cantidad: 190, costoUnitario: 62.5, nroRemision: 'VAL-ARB-001', motivo: 'Vaciado cimiento corrido', registradoEn: diasAtras(18) },
      { id: crypto.randomUUID(), kardexId: kCem.id, itemId: itCol.id, tipo: 'EGRESO', cantidad: 75, costoUnitario: 62.5, nroRemision: 'VAL-ARB-004', motivo: 'Vaciado columnas H-21', registradoEn: diasAtras(8) },
      { id: crypto.randomUUID(), kardexId: kAce.id, tipo: 'INGRESO', cantidad: 140, costoUnitario: 78.0, nroRemision: 'REM-CAMPERO-412', motivo: 'Ingreso fierro 12mm', registradoEn: diasAtras(22) },
      { id: crypto.randomUUID(), kardexId: kAce.id, itemId: itCol.id, tipo: 'EGRESO', cantidad: 122, costoUnitario: 78.0, nroRemision: 'VAL-ARB-005', motivo: 'Armadura columnas y vigas', registradoEn: diasAtras(9) },
      { id: crypto.randomUUID(), kardexId: kAre.id, tipo: 'INGRESO', cantidad: 60, costoUnitario: 135.0, nroRemision: 'REM-SACABA-109', motivo: 'Volqueta arena lavada', registradoEn: diasAtras(24) },
      { id: crypto.randomUUID(), kardexId: kAre.id, itemId: itCim.id, tipo: 'EGRESO', cantidad: 36, costoUnitario: 135.0, nroRemision: 'VAL-ARB-002', motivo: 'Mortero y hormigón', registradoEn: diasAtras(15) },
      { id: crypto.randomUUID(), kardexId: kLad.id, tipo: 'INGRESO', cantidad: 12000, costoUnitario: 1.15, nroRemision: 'REM-CLIZA-774', motivo: 'Ladrillo cerámica Cliza', registradoEn: diasAtras(14) },
      { id: crypto.randomUUID(), kardexId: kLad.id, itemId: itMur.id, tipo: 'EGRESO', cantidad: 7800, costoUnitario: 1.15, nroRemision: 'VAL-ARB-008', motivo: 'Levantamiento aulas bloque A', registradoEn: diasAtras(5) },
    ],
  });

  // Remanentes disponibles en Obra Tolata (ENTREGADA) para probar transferencias
  const kTolCem = await prisma.kardexSaldo.create({
    data: { proyectoId: obraTolata.id, insumoId: insumoMap['CEM-01'].id, saldoCantidad: 28, cppActual: 61.0 },
  });
  await prisma.kardexSaldo.create({
    data: { proyectoId: obraTolata.id, insumoId: insumoMap['ACE-12'].id, saldoCantidad: 15, cppActual: 76.5 },
  });
  await prisma.movimientoAlmacen.create({
    data: { id: crypto.randomUUID(), kardexId: kTolCem.id, tipo: 'INGRESO', cantidad: 28, costoUnitario: 61.0, nroRemision: 'CIERRE-TOL-01', motivo: 'Saldo remanente de cierre Tolata', registradoEn: diasAtras(35) },
  });

  // 8. Trabajadores bolivianos, asistencias, anticipos y destajos
  const trabDefs = [
    { ci: '5284190', nombreCompleto: 'Donato Quispe Mamani', categoria: 'Maestro Albañil', jornalDiario: 220 },
    { ci: '6412038', nombreCompleto: 'Wilber Choque Vargas', categoria: 'Fierrero Especialista', jornalDiario: 210 },
    { ci: '7903412', nombreCompleto: 'Jhonny Rojas Terrazas', categoria: 'Albañil de Segunda', jornalDiario: 180 },
    { ci: '8156234', nombreCompleto: 'Efraín Condori Apaza', categoria: 'Ayudante General', jornalDiario: 140 },
    { ci: '8349102', nombreCompleto: 'Ramiro Vargas Torrico', categoria: 'Ayudante General', jornalDiario: 140 },
  ];
  const trabs = [];
  for (const td of trabDefs) {
    const tr = await prisma.trabajador.upsert({
      where: { ci: td.ci },
      update: { nombreCompleto: td.nombreCompleto, categoria: td.categoria, jornalDiario: td.jornalDiario, activo: true },
      create: td,
    });
    trabs.push(tr);
  }

  for (let d = 1; d <= 5; d++) {
    for (let ti = 0; ti < trabs.length; ti++) {
      await prisma.asistenciaJornal.create({
        data: {
          id: crypto.randomUUID(),
          proyectoId: obraArbieto.id,
          trabajadorId: trabs[ti].id,
          fecha: diasAtras(d),
          fraccion: ti === 4 && d === 3 ? 0.5 : 1.0,
          observacion: ti === 4 && d === 3 ? 'Permiso médico medio día' : 'Jornada normal en obra Arbieto',
        },
      });
    }
  }

  await prisma.anticipoTrabajador.createMany({
    data: [
      { proyectoId: obraArbieto.id, trabajadorId: trabs[0].id, fecha: diasAtras(4), monto: 300, observacion: 'Anticipo quincenal' },
      { proyectoId: obraArbieto.id, trabajadorId: trabs[2].id, fecha: diasAtras(2), monto: 200, observacion: 'Adelanto por pasajes Punata-Arbieto' },
    ],
  });

  // Contratos a Destajo en Arbieto y Tarata (uno VERDE y uno ROJO para métricas reales)
  const ctMur = await prisma.contratoDestajo.create({
    data: {
      proyectoId: obraArbieto.id,
      itemId: itMur.id,
      contratista: 'Cuadrilla Constructora Valle Alto (E. Torrico)',
      precioPactado: 48,
      cantidadContratada: 420,
      pctGarantia: 5,
      fechaInicio: diasAtras(20),
      fechaFin: diasAdelante(15),
    },
  });
  await prisma.avanceDestajo.create({
    data: {
      id: crypto.randomUUID(),
      contratoId: ctMur.id,
      fecha: diasAtras(4),
      cantidadMedida: 230,
      montoRetenidoGarantia: 552,
      semaforo: 'VERDE',
      garantiaLiberada: false,
    },
  });

  const ctTar = await prisma.contratoDestajo.create({
    data: {
      proyectoId: obraTarata.id,
      itemId: itTar.id,
      contratista: 'Subcontrato Encofrados Tarata',
      precioPactado: 65,
      cantidadContratada: 320,
      pctGarantia: 5,
      fechaInicio: diasAtras(18),
      fechaFin: diasAdelante(6),
    },
  });
  await prisma.avanceDestajo.create({
    data: {
      id: crypto.randomUUID(),
      contratoId: ctTar.id,
      fecha: diasAtras(2),
      cantidadMedida: 60,
      montoRetenidoGarantia: 195,
      semaforo: 'ROJO',
      garantiaLiberada: false,
    },
  });

  // 9. Avances físicos, Certificado N° 1 y Portal del Cliente en Arbieto
  const cert1 = await prisma.certificadoAvance.create({
    data: {
      proyectoId: obraArbieto.id,
      numeroCorrelativo: 1,
      fechaCorte: diasAtras(7),
      montoPeriodo: 78540.0,
      porcentajeAcumulado: 28.28,
    },
  });

  const av1 = await prisma.avanceItem.create({
    data: {
      id: crypto.randomUUID(),
      itemId: itExc.id,
      certificadoId: cert1.id,
      fecha: diasAtras(28),
      cantidadEjecutada: 85,
      montoEjecutado: 7854,
    },
  });
  const av2 = await prisma.avanceItem.create({
    data: {
      id: crypto.randomUUID(),
      itemId: itCim.id,
      certificadoId: cert1.id,
      fecha: diasAtras(14),
      cantidadEjecutada: 62.4,
      montoEjecutado: 36223.2,
    },
  });
  const av3 = await prisma.avanceItem.create({
    data: {
      id: crypto.randomUUID(),
      itemId: itCol.id,
      certificadoId: cert1.id,
      fecha: diasAtras(7),
      cantidadEjecutada: 14.06,
      montoEjecutado: 34462.8,
    },
  });
  const av4 = await prisma.avanceItem.create({
    data: {
      id: crypto.randomUUID(),
      itemId: itMur.id,
      fecha: diasAtras(2),
      cantidadEjecutada: 180,
      montoEjecutado: 29700,
    },
  });

  await prisma.evidenciaFotografica.createMany({
    data: [
      {
        id: crypto.randomUUID(),
        avanceItemId: av2.id,
        cloudinaryUrl: 'https://images.unsplash.com/photo-1541888946425-d81bb19240f5?w=800',
        descripcion: 'Vaciado concluido de cimiento corrido H°C° - Bloque A Arbieto',
        visibleCliente: true,
      },
      {
        id: crypto.randomUUID(),
        avanceItemId: av4.id,
        cloudinaryUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800',
        descripcion: 'Elevación de muros ladrillo gambote 6H en aulas norte',
        visibleCliente: true,
      },
    ],
  });

  const demoToken = 'demo-arbieto-2026';
  const tokenHash = crypto.createHash('sha256').update(demoToken).digest('hex');
  await prisma.enlaceCliente.create({
    data: {
      proyectoId: obraArbieto.id,
      tokenHash,
      expiraEn: diasAdelante(30),
      activo: true,
    },
  });

  console.log('Seed completado con éxito!');
  console.log('Usuarios listos (clave Salma2026!):');
  console.log(' - GERENTE:    gerente@salmatecons.bo');
  console.log(' - CAPATAZ:    capataz.arbieto@salmatecons.bo');
  console.log(' - ALMACENERO: almacenero.cbba@salmatecons.bo');
  console.log('Portal Cliente demo: http://localhost:4200/portal/' + demoToken);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

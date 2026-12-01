-- Reglas físicas complementarias en PostgreSQL 16 (CHECKs, índice GIN, Trigger Kardex CPP y Políticas RLS)
-- Se ejecuta como migración complementaria sobre el esquema generado por Prisma.

-- 1. Restricciones CHECK de dominio (Tabla 22 y Tabla 16 de tesis)
ALTER TABLE proyectos
  ADD CONSTRAINT chk_proyectos_plazo CHECK (plazo_dias BETWEEN 1 AND 1825);

ALTER TABLE insumos
  ADD CONSTRAINT chk_insumos_precio CHECK (precio_base > 0),
  ADD CONSTRAINT chk_insumos_rop CHECK (stock_minimo >= 0);

ALTER TABLE composicion_apu
  ADD CONSTRAINT chk_apu_rendimiento CHECK (rendimiento > 0),
  ADD CONSTRAINT chk_apu_merma CHECK (factor_merma BETWEEN 0 AND 0.30);

ALTER TABLE planilla_corte_acero
  ADD CONSTRAINT chk_acero_longitud CHECK (longitud_pieza_m > 0 AND longitud_pieza_m <= 12.0),
  ADD CONSTRAINT chk_acero_piezas CHECK (cantidad_piezas > 0);

ALTER TABLE precedencia_cpm
  ADD CONSTRAINT chk_cpm_no_autociclo CHECK (predecesora_id <> sucesora_id),
  ADD CONSTRAINT chk_cpm_lag CHECK (lag_dias BETWEEN 0 AND 60);

ALTER TABLE kardex_saldo
  ADD CONSTRAINT chk_kardex_saldo_nonneg CHECK (saldo_cantidad >= 0),
  ADD CONSTRAINT chk_kardex_cpp_nonneg CHECK (cpp_actual >= 0);

ALTER TABLE movimiento_almacen
  ADD CONSTRAINT chk_mov_cantidad CHECK (cantidad > 0),
  ADD CONSTRAINT chk_mov_egreso_imputado CHECK (tipo <> 'EGRESO' OR item_id IS NOT NULL);

ALTER TABLE asistencia_jornal
  ADD CONSTRAINT chk_asistencia_fraccion CHECK (fraccion IN (0.0, 0.5, 1.0));

ALTER TABLE contrato_destajo
  ADD CONSTRAINT chk_destajo_fechas CHECK (fecha_fin > fecha_inicio),
  ADD CONSTRAINT chk_destajo_garantia CHECK (pct_garantia BETWEEN 0 AND 15);

-- 2. Índice GIN para parámetros geométricos JSONB en cómputos métricos
CREATE INDEX IF NOT EXISTS idx_item_obra_metadata_gin ON item_obra USING GIN (metadata);

-- 3. Trigger atómico de actualización de Kardex por Costo Promedio Ponderado (CPP)
CREATE OR REPLACE FUNCTION fn_actualizar_kardex_cpp() RETURNS TRIGGER AS $$
DECLARE
  v_saldo NUMERIC(14,4);
  v_cpp   NUMERIC(14,4);
BEGIN
  SELECT saldo_cantidad, cpp_actual
    INTO v_saldo, v_cpp
    FROM kardex_saldo
   WHERE id = NEW.kardex_id
     FOR UPDATE;

  IF NEW.tipo IN ('INGRESO', 'DEVOLUCION', 'REMANENTE') THEN
    UPDATE kardex_saldo
       SET cpp_actual = CASE
                          WHEN (v_saldo + NEW.cantidad) > 0
                          THEN ((v_saldo * v_cpp) + (NEW.cantidad * NEW.costo_unitario)) / (v_saldo + NEW.cantidad)
                          ELSE NEW.costo_unitario
                        END,
           saldo_cantidad = v_saldo + NEW.cantidad
     WHERE id = NEW.kardex_id;
  ELSE
    IF v_saldo < NEW.cantidad THEN
      RAISE EXCEPTION 'Stock insuficiente en Kardex (disponible: %, solicitado: %)', v_saldo, NEW.cantidad;
    END IF;
    NEW.costo_unitario := v_cpp;
    UPDATE kardex_saldo
       SET saldo_cantidad = v_saldo - NEW.cantidad
     WHERE id = NEW.kardex_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_actualizar_kardex_cpp ON movimiento_almacen;
CREATE TRIGGER trg_actualizar_kardex_cpp
  BEFORE INSERT ON movimiento_almacen
  FOR EACH ROW
  EXECUTE FUNCTION fn_actualizar_kardex_cpp();

-- 4. Seguridad declarativa a nivel de filas (Row Level Security - RLS)
ALTER TABLE kardex_saldo ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_kardex_por_obra ON kardex_saldo;
CREATE POLICY rls_kardex_por_obra ON kardex_saldo
  USING (
    current_setting('app.current_role', true) IN ('ADMIN', 'GERENTE')
    OR proyecto_id IN (
      SELECT proyecto_id
        FROM proyecto_asignacion
       WHERE usuario_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    )
  );

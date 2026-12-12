-- ============================================================================
-- RLS, FUNCIONES DE SEGURIDAD E ÍNDICES DE SOPORTE (INCREMENTAL E IDEMPOTENTE)
-- Ejecutar en el SQL Editor de Supabase sobre el esquema ya creado.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. ENDURECER TRIGGER DE REGISTRO DE USUARIOS (EVITAR AUTO-ASIGNACIÓN DE ROL)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.fn_crear_perfil_usuario()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.perfiles_usuario (id_usuario, nombre_mostrar, rol)
    VALUES (
        NEW.id,
        COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'nombre_mostrar'), ''), NEW.email),
        -- Nunca confiar en el rol enviado desde user_metadata en el registro público.
        -- Un ADMIN_FINANCIERO debe promover o vincular perfiles posteriormente.
        'TITULAR_DERECHOS'
    )
    ON CONFLICT (id_usuario) DO NOTHING;

    RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. ESQUEMA PRIVADO Y FUNCIONES HELPER PARA RLS (EVITA RECURSIÓN Y MEJORA RENDIMIENTO)
-- ============================================================================
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT rol
    FROM public.perfiles_usuario
    WHERE id_usuario = (SELECT auth.uid())
      AND activo = TRUE;
$$;

CREATE OR REPLACE FUNCTION private.is_internal_role(allowed_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.perfiles_usuario
        WHERE id_usuario = (SELECT auth.uid())
          AND activo = TRUE
          AND rol = ANY(allowed_roles)
    );
$$;

CREATE OR REPLACE FUNCTION private.can_titular_access_titular(target_titular_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.perfiles_usuario pu
        JOIN public.titulares_derechos td ON td.id_titular = target_titular_id
        WHERE pu.id_usuario = (SELECT auth.uid())
          AND pu.activo = TRUE
          AND pu.id_titular IS NOT NULL
          AND (td.id_titular = pu.id_titular OR td.id_agente = pu.id_titular)
    );
$$;

CREATE OR REPLACE FUNCTION private.can_titular_access_contrato(target_contrato_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.perfiles_usuario pu
        JOIN public.contrato_participantes cp ON cp.id_contrato = target_contrato_id
        JOIN public.titulares_derechos td ON td.id_titular = cp.id_titular
        WHERE pu.id_usuario = (SELECT auth.uid())
          AND pu.activo = TRUE
          AND pu.id_titular IS NOT NULL
          AND (td.id_titular = pu.id_titular OR td.id_agente = pu.id_titular)
    );
$$;

CREATE OR REPLACE FUNCTION private.can_titular_access_obra(target_obra_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.perfiles_usuario pu
        JOIN public.titulares_derechos td
          ON (td.id_titular = pu.id_titular OR td.id_agente = pu.id_titular)
        JOIN public.contrato_participantes cp ON cp.id_titular = td.id_titular
        JOIN public.contratos c ON c.id_contrato = cp.id_contrato
        WHERE pu.id_usuario = (SELECT auth.uid())
          AND pu.activo = TRUE
          AND pu.id_titular IS NOT NULL
          AND c.id_obra = target_obra_id
    );
$$;

CREATE OR REPLACE FUNCTION private.can_titular_access_liquidacion(target_liquidacion_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.liquidaciones_semestrales ls
        WHERE ls.id_liquidacion = target_liquidacion_id
          AND private.can_titular_access_contrato(ls.id_contrato)
    );
$$;

REVOKE ALL ON FUNCTION private.get_my_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_internal_role(TEXT[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_titular_access_titular(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_titular_access_contrato(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_titular_access_obra(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_titular_access_liquidacion(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.get_my_role() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_internal_role(TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_titular_access_titular(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_titular_access_contrato(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_titular_access_obra(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_titular_access_liquidacion(UUID) TO authenticated;

-- ============================================================================
-- 3. ÍNDICES DE SOPORTE PARA JOINS Y POLÍTICAS RLS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_perfiles_usuario_titular ON public.perfiles_usuario (id_titular);
CREATE INDEX IF NOT EXISTS idx_titulares_derechos_agente ON public.titulares_derechos (id_agente);
CREATE INDEX IF NOT EXISTS idx_contrato_participantes_titular ON public.contrato_participantes (id_titular, id_contrato);
CREATE INDEX IF NOT EXISTS idx_contratos_obra ON public.contratos (id_obra);
CREATE INDEX IF NOT EXISTS idx_ediciones_obra ON public.ediciones (id_obra);
CREATE INDEX IF NOT EXISTS idx_anticipos_earnout_titular ON public.anticipos_earnout (id_titular);
CREATE INDEX IF NOT EXISTS idx_derechos_subsidiarios_contrato ON public.derechos_subsidiarios (id_contrato);
CREATE INDEX IF NOT EXISTS idx_reservas_devolucion_contrato ON public.reservas_devolucion (id_contrato);
CREATE INDEX IF NOT EXISTS idx_liquidaciones_semestrales_contrato ON public.liquidaciones_semestrales (id_contrato);
CREATE INDEX IF NOT EXISTS idx_detalle_calculo_tramos_liquidacion ON public.detalle_calculo_tramos (id_liquidacion);
CREATE INDEX IF NOT EXISTS idx_detalle_liq_participantes_titular ON public.detalle_liquidacion_participantes (id_titular, id_liquidacion);

-- ============================================================================
-- 4. ACTIVAR RLS EN LAS 20 TABLAS DEL ESQUEMA PUBLIC
-- ============================================================================
ALTER TABLE public.paises_convenios_fiscales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.titulares_derechos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ediciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contratos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contrato_participantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escalas_regalias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anticipos_earnout ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.derechos_subsidiarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ordenes_produccion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.librerias_cadenas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimientos_inventario ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saldos_consignacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.periodos_liquidacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservas_devolucion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.liquidaciones_semestrales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detalle_calculo_tramos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detalle_liquidacion_participantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alertas_contractuales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perfiles_usuario ENABLE ROW LEVEL SECURITY;

-- Limpiar políticas previas (del esquema inicial)
DROP POLICY IF EXISTS "Acceso personal interno obras" ON public.obras;
DROP POLICY IF EXISTS "Autores ven sus obras" ON public.obras;
DROP POLICY IF EXISTS "Usuarios ven su propio perfil" ON public.perfiles_usuario;

-- ============================================================================
-- 5. POLÍTICAS RLS POR TABLA Y ROL (1 POLÍTICA POR ACCIÓN PARA EVITAR SOLAPAMIENTOS)
-- ============================================================================

-- 5.1 paises_convenios_fiscales
DROP POLICY IF EXISTS "paises_select" ON public.paises_convenios_fiscales;
DROP POLICY IF EXISTS "paises_insert" ON public.paises_convenios_fiscales;
DROP POLICY IF EXISTS "paises_update" ON public.paises_convenios_fiscales;
DROP POLICY IF EXISTS "paises_delete" ON public.paises_convenios_fiscales;
CREATE POLICY "paises_select" ON public.paises_convenios_fiscales
    FOR SELECT TO authenticated
    USING ((SELECT private.get_my_role()) IS NOT NULL);
CREATE POLICY "paises_insert" ON public.paises_convenios_fiscales
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "paises_update" ON public.paises_convenios_fiscales
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "paises_delete" ON public.paises_convenios_fiscales
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));

-- 5.2 titulares_derechos
DROP POLICY IF EXISTS "titulares_select" ON public.titulares_derechos;
DROP POLICY IF EXISTS "titulares_insert" ON public.titulares_derechos;
DROP POLICY IF EXISTS "titulares_update" ON public.titulares_derechos;
DROP POLICY IF EXISTS "titulares_delete" ON public.titulares_derechos;
CREATE POLICY "titulares_select" ON public.titulares_derechos
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR']))
        OR (SELECT private.can_titular_access_titular(id_titular))
    );
CREATE POLICY "titulares_insert" ON public.titulares_derechos
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "titulares_update" ON public.titulares_derechos
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "titulares_delete" ON public.titulares_derechos
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));

-- 5.3 obras
DROP POLICY IF EXISTS "obras_select" ON public.obras;
DROP POLICY IF EXISTS "obras_insert" ON public.obras;
DROP POLICY IF EXISTS "obras_update" ON public.obras;
DROP POLICY IF EXISTS "obras_delete" ON public.obras;
CREATE POLICY "obras_select" ON public.obras
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA']))
        OR (SELECT private.can_titular_access_obra(id_obra))
    );
CREATE POLICY "obras_insert" ON public.obras
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "obras_update" ON public.obras
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "obras_delete" ON public.obras
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));

-- 5.4 ediciones (LOGISTICA también actualiza stock/estado vía trigger de movimientos)
DROP POLICY IF EXISTS "ediciones_select" ON public.ediciones;
DROP POLICY IF EXISTS "ediciones_insert" ON public.ediciones;
DROP POLICY IF EXISTS "ediciones_update" ON public.ediciones;
DROP POLICY IF EXISTS "ediciones_delete" ON public.ediciones;
CREATE POLICY "ediciones_select" ON public.ediciones
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA']))
        OR (SELECT private.can_titular_access_obra(id_obra))
    );
CREATE POLICY "ediciones_insert" ON public.ediciones
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "ediciones_update" ON public.ediciones
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA'])));
CREATE POLICY "ediciones_delete" ON public.ediciones
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));

-- 5.5 contratos (LOGISTICA requiere SELECT para verificar stock mínimo en trigger)
DROP POLICY IF EXISTS "contratos_select" ON public.contratos;
DROP POLICY IF EXISTS "contratos_insert" ON public.contratos;
DROP POLICY IF EXISTS "contratos_update" ON public.contratos;
DROP POLICY IF EXISTS "contratos_delete" ON public.contratos;
CREATE POLICY "contratos_select" ON public.contratos
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA']))
        OR (SELECT private.can_titular_access_contrato(id_contrato))
    );
CREATE POLICY "contratos_insert" ON public.contratos
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "contratos_update" ON public.contratos
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "contratos_delete" ON public.contratos
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));

-- 5.6 contrato_participantes
DROP POLICY IF EXISTS "contrato_participantes_select" ON public.contrato_participantes;
DROP POLICY IF EXISTS "contrato_participantes_insert" ON public.contrato_participantes;
DROP POLICY IF EXISTS "contrato_participantes_update" ON public.contrato_participantes;
DROP POLICY IF EXISTS "contrato_participantes_delete" ON public.contrato_participantes;
CREATE POLICY "contrato_participantes_select" ON public.contrato_participantes
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR']))
        OR (SELECT private.can_titular_access_contrato(id_contrato))
    );
CREATE POLICY "contrato_participantes_insert" ON public.contrato_participantes
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "contrato_participantes_update" ON public.contrato_participantes
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "contrato_participantes_delete" ON public.contrato_participantes
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));

-- 5.7 escalas_regalias
DROP POLICY IF EXISTS "escalas_regalias_select" ON public.escalas_regalias;
DROP POLICY IF EXISTS "escalas_regalias_insert" ON public.escalas_regalias;
DROP POLICY IF EXISTS "escalas_regalias_update" ON public.escalas_regalias;
DROP POLICY IF EXISTS "escalas_regalias_delete" ON public.escalas_regalias;
CREATE POLICY "escalas_regalias_select" ON public.escalas_regalias
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR']))
        OR (SELECT private.can_titular_access_contrato(id_contrato))
    );
CREATE POLICY "escalas_regalias_insert" ON public.escalas_regalias
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "escalas_regalias_update" ON public.escalas_regalias
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "escalas_regalias_delete" ON public.escalas_regalias
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));

-- 5.8 anticipos_earnout
DROP POLICY IF EXISTS "anticipos_select" ON public.anticipos_earnout;
DROP POLICY IF EXISTS "anticipos_insert" ON public.anticipos_earnout;
DROP POLICY IF EXISTS "anticipos_update" ON public.anticipos_earnout;
DROP POLICY IF EXISTS "anticipos_delete" ON public.anticipos_earnout;
CREATE POLICY "anticipos_select" ON public.anticipos_earnout
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR']))
        OR (SELECT private.can_titular_access_titular(id_titular))
    );
CREATE POLICY "anticipos_insert" ON public.anticipos_earnout
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "anticipos_update" ON public.anticipos_earnout
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "anticipos_delete" ON public.anticipos_earnout
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));

-- 5.9 derechos_subsidiarios
DROP POLICY IF EXISTS "derechos_sub_select" ON public.derechos_subsidiarios;
DROP POLICY IF EXISTS "derechos_sub_insert" ON public.derechos_subsidiarios;
DROP POLICY IF EXISTS "derechos_sub_update" ON public.derechos_subsidiarios;
DROP POLICY IF EXISTS "derechos_sub_delete" ON public.derechos_subsidiarios;
CREATE POLICY "derechos_sub_select" ON public.derechos_subsidiarios
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR']))
        OR (SELECT private.can_titular_access_contrato(id_contrato))
    );
CREATE POLICY "derechos_sub_insert" ON public.derechos_subsidiarios
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "derechos_sub_update" ON public.derechos_subsidiarios
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "derechos_sub_delete" ON public.derechos_subsidiarios
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));

-- 5.10 ordenes_produccion
DROP POLICY IF EXISTS "ordenes_produccion_select" ON public.ordenes_produccion;
DROP POLICY IF EXISTS "ordenes_produccion_insert" ON public.ordenes_produccion;
DROP POLICY IF EXISTS "ordenes_produccion_update" ON public.ordenes_produccion;
DROP POLICY IF EXISTS "ordenes_produccion_delete" ON public.ordenes_produccion;
CREATE POLICY "ordenes_produccion_select" ON public.ordenes_produccion
    FOR SELECT TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA'])));
CREATE POLICY "ordenes_produccion_insert" ON public.ordenes_produccion
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])));
CREATE POLICY "ordenes_produccion_update" ON public.ordenes_produccion
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])));
CREATE POLICY "ordenes_produccion_delete" ON public.ordenes_produccion
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])));

-- 5.11 librerias_cadenas
DROP POLICY IF EXISTS "librerias_select" ON public.librerias_cadenas;
DROP POLICY IF EXISTS "librerias_insert" ON public.librerias_cadenas;
DROP POLICY IF EXISTS "librerias_update" ON public.librerias_cadenas;
DROP POLICY IF EXISTS "librerias_delete" ON public.librerias_cadenas;
CREATE POLICY "librerias_select" ON public.librerias_cadenas
    FOR SELECT TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA'])));
CREATE POLICY "librerias_insert" ON public.librerias_cadenas
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])));
CREATE POLICY "librerias_update" ON public.librerias_cadenas
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])));
CREATE POLICY "librerias_delete" ON public.librerias_cadenas
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])));

-- 5.12 movimientos_inventario
DROP POLICY IF EXISTS "movimientos_select" ON public.movimientos_inventario;
DROP POLICY IF EXISTS "movimientos_insert" ON public.movimientos_inventario;
DROP POLICY IF EXISTS "movimientos_update" ON public.movimientos_inventario;
DROP POLICY IF EXISTS "movimientos_delete" ON public.movimientos_inventario;
CREATE POLICY "movimientos_select" ON public.movimientos_inventario
    FOR SELECT TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA'])));
CREATE POLICY "movimientos_insert" ON public.movimientos_inventario
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])));
CREATE POLICY "movimientos_update" ON public.movimientos_inventario
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "movimientos_delete" ON public.movimientos_inventario
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));

-- 5.13 saldos_consignacion
DROP POLICY IF EXISTS "saldos_select" ON public.saldos_consignacion;
DROP POLICY IF EXISTS "saldos_insert" ON public.saldos_consignacion;
DROP POLICY IF EXISTS "saldos_update" ON public.saldos_consignacion;
DROP POLICY IF EXISTS "saldos_delete" ON public.saldos_consignacion;
CREATE POLICY "saldos_select" ON public.saldos_consignacion
    FOR SELECT TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA'])));
CREATE POLICY "saldos_insert" ON public.saldos_consignacion
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])));
CREATE POLICY "saldos_update" ON public.saldos_consignacion
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'LOGISTICA'])));
CREATE POLICY "saldos_delete" ON public.saldos_consignacion
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));

-- 5.14 periodos_liquidacion
DROP POLICY IF EXISTS "periodos_select" ON public.periodos_liquidacion;
DROP POLICY IF EXISTS "periodos_insert" ON public.periodos_liquidacion;
DROP POLICY IF EXISTS "periodos_update" ON public.periodos_liquidacion;
DROP POLICY IF EXISTS "periodos_delete" ON public.periodos_liquidacion;
CREATE POLICY "periodos_select" ON public.periodos_liquidacion
    FOR SELECT TO authenticated
    USING ((SELECT private.get_my_role()) IS NOT NULL);
CREATE POLICY "periodos_insert" ON public.periodos_liquidacion
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "periodos_update" ON public.periodos_liquidacion
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "periodos_delete" ON public.periodos_liquidacion
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));

-- 5.15 reservas_devolucion
DROP POLICY IF EXISTS "reservas_select" ON public.reservas_devolucion;
DROP POLICY IF EXISTS "reservas_insert" ON public.reservas_devolucion;
DROP POLICY IF EXISTS "reservas_update" ON public.reservas_devolucion;
DROP POLICY IF EXISTS "reservas_delete" ON public.reservas_devolucion;
CREATE POLICY "reservas_select" ON public.reservas_devolucion
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR']))
        OR (SELECT private.can_titular_access_contrato(id_contrato))
    );
CREATE POLICY "reservas_insert" ON public.reservas_devolucion
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "reservas_update" ON public.reservas_devolucion
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "reservas_delete" ON public.reservas_devolucion
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));

-- 5.16 liquidaciones_semestrales
DROP POLICY IF EXISTS "liquidaciones_select" ON public.liquidaciones_semestrales;
DROP POLICY IF EXISTS "liquidaciones_insert" ON public.liquidaciones_semestrales;
DROP POLICY IF EXISTS "liquidaciones_update" ON public.liquidaciones_semestrales;
DROP POLICY IF EXISTS "liquidaciones_delete" ON public.liquidaciones_semestrales;
CREATE POLICY "liquidaciones_select" ON public.liquidaciones_semestrales
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR']))
        OR (SELECT private.can_titular_access_contrato(id_contrato))
    );
CREATE POLICY "liquidaciones_insert" ON public.liquidaciones_semestrales
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "liquidaciones_update" ON public.liquidaciones_semestrales
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "liquidaciones_delete" ON public.liquidaciones_semestrales
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));

-- 5.17 detalle_calculo_tramos
DROP POLICY IF EXISTS "detalle_tramos_select" ON public.detalle_calculo_tramos;
DROP POLICY IF EXISTS "detalle_tramos_insert" ON public.detalle_calculo_tramos;
DROP POLICY IF EXISTS "detalle_tramos_update" ON public.detalle_calculo_tramos;
DROP POLICY IF EXISTS "detalle_tramos_delete" ON public.detalle_calculo_tramos;
CREATE POLICY "detalle_tramos_select" ON public.detalle_calculo_tramos
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR']))
        OR (SELECT private.can_titular_access_liquidacion(id_liquidacion))
    );
CREATE POLICY "detalle_tramos_insert" ON public.detalle_calculo_tramos
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "detalle_tramos_update" ON public.detalle_calculo_tramos
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "detalle_tramos_delete" ON public.detalle_calculo_tramos
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));

-- 5.18 detalle_liquidacion_participantes
DROP POLICY IF EXISTS "detalle_participantes_select" ON public.detalle_liquidacion_participantes;
DROP POLICY IF EXISTS "detalle_participantes_insert" ON public.detalle_liquidacion_participantes;
DROP POLICY IF EXISTS "detalle_participantes_update" ON public.detalle_liquidacion_participantes;
DROP POLICY IF EXISTS "detalle_participantes_delete" ON public.detalle_liquidacion_participantes;
CREATE POLICY "detalle_participantes_select" ON public.detalle_liquidacion_participantes
    FOR SELECT TO authenticated
    USING (
        (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR']))
        OR (SELECT private.can_titular_access_titular(id_titular))
    );
CREATE POLICY "detalle_participantes_insert" ON public.detalle_liquidacion_participantes
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "detalle_participantes_update" ON public.detalle_liquidacion_participantes
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "detalle_participantes_delete" ON public.detalle_liquidacion_participantes
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));

-- 5.19 alertas_contractuales (LOGISTICA inserta vía trigger al detectar stock mínimo)
DROP POLICY IF EXISTS "alertas_select" ON public.alertas_contractuales;
DROP POLICY IF EXISTS "alertas_insert" ON public.alertas_contractuales;
DROP POLICY IF EXISTS "alertas_update" ON public.alertas_contractuales;
DROP POLICY IF EXISTS "alertas_delete" ON public.alertas_contractuales;
CREATE POLICY "alertas_select" ON public.alertas_contractuales
    FOR SELECT TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA'])));
CREATE POLICY "alertas_insert" ON public.alertas_contractuales
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA'])));
CREATE POLICY "alertas_update" ON public.alertas_contractuales
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO', 'EDITOR'])));
CREATE POLICY "alertas_delete" ON public.alertas_contractuales
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));

-- 5.20 perfiles_usuario (Usuario solo lee su perfil; ADMIN_FINANCIERO gestiona roles)
DROP POLICY IF EXISTS "perfiles_select" ON public.perfiles_usuario;
DROP POLICY IF EXISTS "perfiles_insert" ON public.perfiles_usuario;
DROP POLICY IF EXISTS "perfiles_update" ON public.perfiles_usuario;
DROP POLICY IF EXISTS "perfiles_delete" ON public.perfiles_usuario;
CREATE POLICY "perfiles_select" ON public.perfiles_usuario
    FOR SELECT TO authenticated
    USING (
        id_usuario = (SELECT auth.uid())
        OR (SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO']))
    );
CREATE POLICY "perfiles_insert" ON public.perfiles_usuario
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "perfiles_update" ON public.perfiles_usuario
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])))
    WITH CHECK ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));
CREATE POLICY "perfiles_delete" ON public.perfiles_usuario
    FOR DELETE TO authenticated
    USING ((SELECT private.is_internal_role(ARRAY['ADMIN_FINANCIERO'])));

COMMIT;

-- ============================================================================
-- NOTA PARA PRUEBAS EN SUPABASE SQL EDITOR:
-- Tras crear un usuario de prueba en Authentication -> Users, puedes darle rol
-- administrativo para probar el sistema ejecutando:
--
-- UPDATE public.perfiles_usuario
-- SET rol = 'ADMIN_FINANCIERO'
-- WHERE id_usuario = '<UUID_DEL_USUARIO>';
-- ============================================================================

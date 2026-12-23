-- ============================================================================
-- RF-02: RPC ATÓMICA PARA REGISTRAR CONTRATO COMPLETO (ACID - RNF-03)
-- Ejecutar en el SQL Editor de Supabase sobre el esquema ya creado con RLS.
--
-- SECURITY INVOKER garantiza que las políticas RLS de contratos,
-- contrato_participantes, escalas_regalias y anticipos_earnout se apliquen
-- exactamente según el rol del usuario autenticado (ADMIN_FINANCIERO / EDITOR).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.registrar_contrato_completo(
    p_contrato jsonb,
    p_participantes jsonb,
    p_escalas jsonb,
    p_anticipos jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_id_contrato uuid;
    v_suma_reparto numeric(8,2);
    v_item jsonb;
BEGIN
    IF jsonb_typeof(p_participantes) IS DISTINCT FROM 'array'
       OR jsonb_array_length(p_participantes) = 0 THEN
        RAISE EXCEPTION 'Debe incluir al menos un participante en el contrato.'
            USING ERRCODE = '22023';
    END IF;

    IF jsonb_typeof(p_escalas) IS DISTINCT FROM 'array'
       OR jsonb_array_length(p_escalas) = 0 THEN
        RAISE EXCEPTION 'Debe incluir al menos una escala progresiva de regalías.'
            USING ERRCODE = '22023';
    END IF;

    SELECT COALESCE(SUM((elem->>'porcentaje_reparto')::numeric(5,2)), 0)
    INTO v_suma_reparto
    FROM jsonb_array_elements(p_participantes) AS elem;

    IF v_suma_reparto <> 100.00 THEN
        RAISE EXCEPTION 'La suma del reparto porcentual debe ser exactamente 100.00%% (actual: % %%).', v_suma_reparto
            USING ERRCODE = '22023';
    END IF;

    -- 1. Cabecera del contrato
    INSERT INTO public.contratos (
        id_obra,
        codigo_contrato,
        fecha_firma,
        fecha_inicio_vigencia,
        fecha_caducidad,
        stock_minimo_contractual,
        porcentaje_reserva_devolucion,
        meses_retencion_reserva,
        url_pdf_contrato,
        estado
    )
    VALUES (
        (p_contrato->>'id_obra')::uuid,
        TRIM(p_contrato->>'codigo_contrato'),
        (p_contrato->>'fecha_firma')::date,
        (p_contrato->>'fecha_inicio_vigencia')::date,
        (p_contrato->>'fecha_caducidad')::date,
        (p_contrato->>'stock_minimo_contractual')::int,
        (p_contrato->>'porcentaje_reserva_devolucion')::numeric(5,2),
        (p_contrato->>'meses_retencion_reserva')::int,
        NULLIF(TRIM(p_contrato->>'url_pdf_contrato'), ''),
        COALESCE(NULLIF(TRIM(p_contrato->>'estado'), ''), 'Vigente')
    )
    RETURNING id_contrato INTO v_id_contrato;

    -- 2. Participantes (autores, coautores, ilustradores)
    FOR v_item IN SELECT value FROM jsonb_array_elements(p_participantes)
    LOOP
        INSERT INTO public.contrato_participantes (
            id_contrato,
            id_titular,
            rol_en_obra,
            porcentaje_reparto
        )
        VALUES (
            v_id_contrato,
            (v_item->>'id_titular')::uuid,
            v_item->>'rol_en_obra',
            (v_item->>'porcentaje_reparto')::numeric(5,2)
        );
    END LOOP;

    -- 3. Escalas progresivas de regalías (INT4RANGE con EXCLUDE USING GIST)
    FOR v_item IN SELECT value FROM jsonb_array_elements(p_escalas)
    LOOP
        INSERT INTO public.escalas_regalias (
            id_contrato,
            formato_aplicable,
            canal_venta,
            rango_ejemplares,
            porcentaje_regalia
        )
        VALUES (
            v_id_contrato,
            v_item->>'formato_aplicable',
            v_item->>'canal_venta',
            (v_item->>'rango_ejemplares')::int4range,
            (v_item->>'porcentaje_regalia')::numeric(5,2)
        );
    END LOOP;

    -- 4. Hitos de anticipo (Earn-Out) opcionales
    IF p_anticipos IS NOT NULL
       AND jsonb_typeof(p_anticipos) = 'array'
       AND jsonb_array_length(p_anticipos) > 0 THEN
        FOR v_item IN SELECT value FROM jsonb_array_elements(p_anticipos)
        LOOP
            INSERT INTO public.anticipos_earnout (
                id_contrato,
                id_titular,
                hito_pago,
                monto_pactado,
                monto_desembolsado,
                saldo_pendiente_amortizar,
                fecha_desembolso,
                estado
            )
            VALUES (
                v_id_contrato,
                (v_item->>'id_titular')::uuid,
                v_item->>'hito_pago',
                (v_item->>'monto_pactado')::numeric(12,4),
                (v_item->>'monto_desembolsado')::numeric(12,4),
                (v_item->>'saldo_pendiente_amortizar')::numeric(12,4),
                NULLIF(TRIM(v_item->>'fecha_desembolso'), '')::date,
                v_item->>'estado'
            );
        END LOOP;
    END IF;

    RETURN v_id_contrato;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_contrato_completo(jsonb, jsonb, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_contrato_completo(jsonb, jsonb, jsonb, jsonb) TO authenticated;


-- ============================================================================
-- 0. EXTENSIONES NECESARIAS EN SUPABASE
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "btree_gist"; -- Permite validar rangos INT4RANGE sin solapamiento
CREATE EXTENSION IF NOT EXISTS "vector";     -- Habilita pgvector para búsqueda semántica IA

-- ============================================================================
-- SUBSISTEMA I: PROPIEDAD INTELECTUAL, REGALÍAS Y ANTICIPOS (9 TABLAS)
-- ============================================================================

CREATE TABLE paises_convenios_fiscales (
    id_pais SERIAL PRIMARY KEY,
    codigo_iso CHAR(2) UNIQUE NOT NULL,
    nombre_pais VARCHAR(100) NOT NULL,
    porcentaje_retencion_estandar NUMERIC(5,2) NOT NULL CHECK (porcentaje_retencion_estandar >= 0),
    aplica_convenio_doble_tributacion BOOLEAN DEFAULT FALSE NOT NULL
);

CREATE TABLE titulares_derechos (
    id_titular UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_pais_residencia INT NOT NULL REFERENCES paises_convenios_fiscales(id_pais),
    id_agente UUID NULL REFERENCES titulares_derechos(id_titular),
    nombre_completo VARCHAR(150) NOT NULL,
    rol_principal VARCHAR(40) NOT NULL CHECK (rol_principal IN ('Autor', 'Coautor', 'Ilustrador', 'Traductor', 'Agente')),
    identificacion_fiscal VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    porcentaje_comision_agente NUMERIC(5,2) DEFAULT 0.00 NOT NULL CHECK (porcentaje_comision_agente BETWEEN 0 AND 100),
    datos_bancarios JSONB
);

CREATE TABLE obras (
    id_obra UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    titulo VARCHAR(250) NOT NULL,
    genero VARCHAR(80),
    idioma_original VARCHAR(50) NOT NULL,
    sinopsis TEXT,
    fecha_registro DATE NOT NULL DEFAULT CURRENT_DATE,
    embedding_sinopsis VECTOR(1536)
);

CREATE TABLE ediciones (
    id_edicion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_obra UUID NOT NULL REFERENCES obras(id_obra) ON DELETE CASCADE,
    isbn VARCHAR(20) UNIQUE NOT NULL,
    formato VARCHAR(40) NOT NULL CHECK (formato IN ('Tapa dura', 'Bolsillo', 'Ebook', 'Audiolibro', 'Club de lectores')),
    precio_venta_publico NUMERIC(12,4) NOT NULL CHECK (precio_venta_publico >= 0),
    stock_actual_almacen INT DEFAULT 0 NOT NULL CHECK (stock_actual_almacen >= 0),
    estado_catalogo VARCHAR(30) DEFAULT 'Activa' NOT NULL CHECK (estado_catalogo IN ('Activa', 'En riesgo', 'Out-of-print'))
);

CREATE TABLE contratos (
    id_contrato UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_obra UUID NOT NULL REFERENCES obras(id_obra),
    codigo_contrato VARCHAR(50) UNIQUE NOT NULL,
    fecha_firma DATE NOT NULL,
    fecha_inicio_vigencia DATE NOT NULL,
    fecha_caducidad DATE NOT NULL,
    stock_minimo_contractual INT NOT NULL CHECK (stock_minimo_contractual >= 0),
    porcentaje_reserva_devolucion NUMERIC(5,2) NOT NULL CHECK (porcentaje_reserva_devolucion BETWEEN 0 AND 100),
    meses_retencion_reserva INT NOT NULL CHECK (meses_retencion_reserva >= 0),
    url_pdf_contrato TEXT,
    estado VARCHAR(30) DEFAULT 'Vigente' NOT NULL CHECK (estado IN ('Vigente', 'Por vencer', 'Revertido')),
    CONSTRAINT chk_fechas_contrato CHECK (fecha_caducidad > fecha_inicio_vigencia)
);

CREATE TABLE contrato_participantes (
    id_participacion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_contrato UUID NOT NULL REFERENCES contratos(id_contrato) ON DELETE CASCADE,
    id_titular UUID NOT NULL REFERENCES titulares_derechos(id_titular),
    rol_en_obra VARCHAR(40) NOT NULL CHECK (rol_en_obra IN ('Autor principal', 'Coautor', 'Ilustrador')),
    porcentaje_reparto NUMERIC(5,2) NOT NULL CHECK (porcentaje_reparto > 0 AND porcentaje_reparto <= 100),
    UNIQUE (id_contrato, id_titular)
);

CREATE TABLE escalas_regalias (
    id_escala UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_contrato UUID NOT NULL REFERENCES contratos(id_contrato) ON DELETE CASCADE,
    formato_aplicable VARCHAR(40) NOT NULL,
    canal_venta VARCHAR(40) NOT NULL CHECK (canal_venta IN ('Nacional', 'Exportación', 'Gran descuento', 'Club de lectores')),
    rango_ejemplares INT4RANGE NOT NULL,
    porcentaje_regalia NUMERIC(5,2) NOT NULL CHECK (porcentaje_regalia >= 0 AND porcentaje_regalia <= 100),
    -- Impide a nivel de motor que dos escalas del mismo contrato/formato/canal se crucen
    CONSTRAINT excl_rango_sin_solapamiento EXCLUDE USING GIST (
        id_contrato WITH =,
        formato_aplicable WITH =,
        canal_venta WITH =,
        rango_ejemplares WITH &&
    )
);

CREATE TABLE anticipos_earnout (
    id_anticipo UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_contrato UUID NOT NULL REFERENCES contratos(id_contrato) ON DELETE CASCADE,
    id_titular UUID NOT NULL REFERENCES titulares_derechos(id_titular),
    hito_pago VARCHAR(40) NOT NULL CHECK (hito_pago IN ('Firma', 'Entrega manuscrito', 'Publicación')),
    monto_pactado NUMERIC(12,4) NOT NULL CHECK (monto_pactado >= 0),
    monto_desembolsado NUMERIC(12,4) DEFAULT 0.0000 NOT NULL CHECK (monto_desembolsado >= 0),
    saldo_pendiente_amortizar NUMERIC(12,4) NOT NULL CHECK (saldo_pendiente_amortizar >= 0),
    fecha_desembolso DATE,
    estado VARCHAR(30) DEFAULT 'Pendiente' NOT NULL CHECK (estado IN ('Pendiente', 'Amortizando', 'Cubierto'))
);

CREATE TABLE derechos_subsidiarios (
    id_sub_licencia UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_contrato UUID NOT NULL REFERENCES contratos(id_contrato),
    tipo_derecho VARCHAR(40) NOT NULL CHECK (tipo_derecho IN ('Traducción', 'Audiovisual', 'Club de lectores')),
    tercero_licenciatario VARCHAR(150) NOT NULL,
    territorio VARCHAR(100) NOT NULL,
    idioma_destino VARCHAR(50),
    ingreso_bruto NUMERIC(12,4) NOT NULL CHECK (ingreso_bruto >= 0),
    porcentaje_reparto_autor NUMERIC(5,2) NOT NULL CHECK (porcentaje_reparto_autor BETWEEN 0 AND 100),
    fecha_cobro DATE NOT NULL,
    liquidado BOOLEAN DEFAULT FALSE NOT NULL
);

-- ============================================================================
-- SUBSISTEMA II: PRODUCCIÓN GRÁFICA E INVENTARIOS EN TERCEROS (4 TABLAS)
-- ============================================================================

CREATE TABLE ordenes_produccion (
    id_orden UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_edicion UUID NOT NULL REFERENCES ediciones(id_edicion),
    numero_tirada INT NOT NULL CHECK (numero_tirada > 0),
    imprenta VARCHAR(150) NOT NULL,
    cantidad_producida INT NOT NULL CHECK (cantidad_producida > 0),
    costo_papel NUMERIC(12,4) NOT NULL CHECK (costo_papel >= 0),
    costo_impresion_encuadernacion NUMERIC(12,4) NOT NULL CHECK (costo_impresion_encuadernacion >= 0),
    fecha_ingreso_bodega DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE librerias_cadenas (
    id_libreria UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    razon_social VARCHAR(150) NOT NULL,
    pais VARCHAR(100) NOT NULL,
    modalidad_comercial VARCHAR(30) NOT NULL CHECK (modalidad_comercial IN ('Venta firme', 'Consignación', 'Mixta')),
    plazo_devolucion_dias INT DEFAULT 90 NOT NULL CHECK (plazo_devolucion_dias >= 0)
);

CREATE TABLE movimientos_inventario (
    id_movimiento UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_edicion UUID NOT NULL REFERENCES ediciones(id_edicion),
    id_libreria UUID NULL REFERENCES librerias_cadenas(id_libreria),
    tipo_movimiento VARCHAR(40) NOT NULL CHECK (
        tipo_movimiento IN ('Ingreso_Produccion', 'Envio_Consignacion', 'Venta_Firme', 'Venta_Caja_Consignacion', 'Devolucion_Fisica', 'Merma_Destruccion')
    ),
    cantidad_ejemplares INT NOT NULL CHECK (cantidad_ejemplares > 0),
    precio_unitario_neto NUMERIC(12,4) NOT NULL CHECK (precio_unitario_neto >= 0),
    porcentaje_descuento NUMERIC(5,2) DEFAULT 0.00 NOT NULL CHECK (porcentaje_descuento BETWEEN 0 AND 100),
    fecha_movimiento TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    computado_en_liquidacion BOOLEAN DEFAULT FALSE NOT NULL
);

CREATE TABLE saldos_consignacion (
    id_saldo UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_edicion UUID NOT NULL REFERENCES ediciones(id_edicion),
    id_libreria UUID NOT NULL REFERENCES librerias_cadenas(id_libreria),
    ejemplares_en_deposito INT DEFAULT 0 NOT NULL CHECK (ejemplares_en_deposito >= 0),
    ultima_actualizacion TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (id_edicion, id_libreria)
);

-- ============================================================================
-- SUBSISTEMA III: MOTOR SEMESTRAL Y RESERVAS RODANTES (5 TABLAS)
-- ============================================================================

CREATE TABLE periodos_liquidacion (
    id_periodo UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo_semestre VARCHAR(20) UNIQUE NOT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_corte DATE NOT NULL,
    estado VARCHAR(30) DEFAULT 'Abierto' NOT NULL CHECK (estado IN ('Abierto', 'En_Proceso', 'Cerrado')),
    CONSTRAINT chk_fechas_periodo CHECK (fecha_corte > fecha_inicio)
);

CREATE TABLE reservas_devolucion (
    id_reserva UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_contrato UUID NOT NULL REFERENCES contratos(id_contrato),
    id_periodo_constitucion UUID NOT NULL REFERENCES periodos_liquidacion(id_periodo),
    id_periodo_liberacion UUID NULL REFERENCES periodos_liquidacion(id_periodo),
    monto_retenido NUMERIC(12,4) NOT NULL CHECK (monto_retenido >= 0),
    monto_descontado_por_returns NUMERIC(12,4) DEFAULT 0.0000 NOT NULL CHECK (monto_descontado_por_returns >= 0),
    monto_liberado_neto NUMERIC(12,4) DEFAULT 0.0000 NOT NULL CHECK (monto_liberado_neto >= 0),
    estado VARCHAR(30) DEFAULT 'Retenida' NOT NULL CHECK (estado IN ('Retenida', 'Liberada'))
);

CREATE TABLE liquidaciones_semestrales (
    id_liquidacion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_contrato UUID NOT NULL REFERENCES contratos(id_contrato),
    id_periodo UUID NOT NULL REFERENCES periodos_liquidacion(id_periodo),
    regalias_brutas_ventas NUMERIC(12,4) NOT NULL,
    regalias_derechos_subsidiarios NUMERIC(12,4) NOT NULL,
    menos_reserva_constituida NUMERIC(12,4) NOT NULL,
    mas_reserva_liberada NUMERIC(12,4) NOT NULL,
    regalias_netas_semestre NUMERIC(12,4) NOT NULL,
    url_pdf_liquidacion TEXT,
    estado_cierre VARCHAR(30) DEFAULT 'Borrador' NOT NULL CHECK (estado_cierre IN ('Borrador', 'Aprobada', 'Pagada')),
    UNIQUE (id_contrato, id_periodo)
);

CREATE TABLE detalle_calculo_tramos (
    id_calculo UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_liquidacion UUID NOT NULL REFERENCES liquidaciones_semestrales(id_liquidacion) ON DELETE CASCADE,
    id_edicion UUID NOT NULL REFERENCES ediciones(id_edicion),
    id_escala UUID NOT NULL REFERENCES escalas_regalias(id_escala),
    unidades_tramo INT NOT NULL CHECK (unidades_tramo > 0),
    tasa_aplicada NUMERIC(5,2) NOT NULL,
    monto_regalia NUMERIC(12,4) NOT NULL
);

CREATE TABLE detalle_liquidacion_participantes (
    id_detalle UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_liquidacion UUID NOT NULL REFERENCES liquidaciones_semestrales(id_liquidacion) ON DELETE CASCADE,
    id_titular UUID NOT NULL REFERENCES titulares_derechos(id_titular),
    porcentaje_participacion NUMERIC(5,2) NOT NULL,
    monto_bruto_asignado NUMERIC(12,4) NOT NULL,
    amortizacion_earnout_aplicada NUMERIC(12,4) DEFAULT 0.0000 NOT NULL,
    comision_agente_descontada NUMERIC(12,4) DEFAULT 0.0000 NOT NULL,
    base_imponible NUMERIC(12,4) NOT NULL,
    porcentaje_impuesto_aplicado NUMERIC(5,2) NOT NULL,
    monto_retencion_fiscal NUMERIC(12,4) NOT NULL,
    monto_neto_giro NUMERIC(12,4) NOT NULL
);

-- ============================================================================
-- SUBSISTEMA IV: VIGILANCIA CONTRACTUAL Y ALERTAS N8N (1 TABLA)
-- ============================================================================

CREATE TABLE alertas_contractuales (
    id_alerta UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_contrato UUID NOT NULL REFERENCES contratos(id_contrato),
    id_edicion UUID NULL REFERENCES ediciones(id_edicion),
    tipo_alerta VARCHAR(50) NOT NULL CHECK (
        tipo_alerta IN ('Stock_Minimo_OutOfPrint', 'Caducidad_Contrato', 'Anomalia_Devoluciones', 'Anticipo_Cubierto')
    ),
    descripcion TEXT NOT NULL,
    notificado_n8n BOOLEAN DEFAULT FALSE NOT NULL,
    fecha_creacion TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    estado VARCHAR(30) DEFAULT 'Activa' NOT NULL CHECK (estado IN ('Activa', 'Resuelta'))
);

-- ============================================================================
-- TRANSVERSAL: SEGURIDAD Y CONTROL DE ACCESO RBAC (1 TABLA)
-- ============================================================================

CREATE TABLE perfiles_usuario (
    id_usuario UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    id_titular UUID NULL REFERENCES titulares_derechos(id_titular),
    nombre_mostrar VARCHAR(150) NOT NULL,
    rol VARCHAR(30) DEFAULT 'EDITOR' NOT NULL CHECK (rol IN ('ADMIN_FINANCIERO', 'EDITOR', 'LOGISTICA', 'TITULAR_DERECHOS')),
    activo BOOLEAN DEFAULT TRUE NOT NULL,
    fecha_creacion TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- TRIGGERS AUTOMÁTICOS (INVENTARIO, ALERTAS OUT-OF-PRINT Y AUTH)
-- ============================================================================

-- 1. Trigger para actualizar stock en almacén, saldos en consignación y alertas
CREATE OR REPLACE FUNCTION fn_procesar_movimiento_inventario()
RETURNS TRIGGER AS $$
DECLARE
    v_nuevo_stock INT;
    v_id_obra UUID;
    v_contrato RECORD;
BEGIN
    -- Actualizar inventario según tipo de movimiento
    IF NEW.tipo_movimiento = 'Ingreso_Produccion' THEN
        UPDATE ediciones SET stock_actual_almacen = stock_actual_almacen + NEW.cantidad_ejemplares
        WHERE id_edicion = NEW.id_edicion RETURNING stock_actual_almacen, id_obra INTO v_nuevo_stock, v_id_obra;

    ELSIF NEW.tipo_movimiento = 'Envio_Consignacion' THEN
        UPDATE ediciones SET stock_actual_almacen = stock_actual_almacen - NEW.cantidad_ejemplares
        WHERE id_edicion = NEW.id_edicion RETURNING stock_actual_almacen, id_obra INTO v_nuevo_stock, v_id_obra;

        INSERT INTO saldos_consignacion (id_edicion, id_libreria, ejemplares_en_deposito, ultima_actualizacion)
        VALUES (NEW.id_edicion, NEW.id_libreria, NEW.cantidad_ejemplares, NOW())
        ON CONFLICT (id_edicion, id_libreria)
        DO UPDATE SET ejemplares_en_deposito = saldos_consignacion.ejemplares_en_deposito + NEW.cantidad_ejemplares,
                      ultima_actualizacion = NOW();

    ELSIF NEW.tipo_movimiento IN ('Venta_Firme', 'Merma_Destruccion') THEN
        UPDATE ediciones SET stock_actual_almacen = stock_actual_almacen - NEW.cantidad_ejemplares
        WHERE id_edicion = NEW.id_edicion RETURNING stock_actual_almacen, id_obra INTO v_nuevo_stock, v_id_obra;

    ELSIF NEW.tipo_movimiento = 'Venta_Caja_Consignacion' THEN
        UPDATE saldos_consignacion
        SET ejemplares_en_deposito = ejemplares_en_deposito - NEW.cantidad_ejemplares,
            ultima_actualizacion = NOW()
        WHERE id_edicion = NEW.id_edicion AND id_libreria = NEW.id_libreria;

        SELECT stock_actual_almacen, id_obra INTO v_nuevo_stock, v_id_obra FROM ediciones WHERE id_edicion = NEW.id_edicion;

    ELSIF NEW.tipo_movimiento = 'Devolucion_Fisica' THEN
        UPDATE ediciones SET stock_actual_almacen = stock_actual_almacen + NEW.cantidad_ejemplares
        WHERE id_edicion = NEW.id_edicion RETURNING stock_actual_almacen, id_obra INTO v_nuevo_stock, v_id_obra;

        UPDATE saldos_consignacion
        SET ejemplares_en_deposito = ejemplares_en_deposito - NEW.cantidad_ejemplares,
            ultima_actualizacion = NOW()
        WHERE id_edicion = NEW.id_edicion AND id_libreria = NEW.id_libreria;
    END IF;

    -- Verificar si el stock cayó por debajo del mínimo contractual (Riesgo Out-of-Print)
    FOR v_contrato IN
        SELECT id_contrato, stock_minimo_contractual FROM contratos
        WHERE id_obra = v_id_obra AND estado = 'Vigente'
    LOOP
        IF v_nuevo_stock < v_contrato.stock_minimo_contractual THEN
            UPDATE ediciones SET estado_catalogo = 'En riesgo' WHERE id_edicion = NEW.id_edicion;
            
            IF NOT EXISTS (
                SELECT 1 FROM alertas_contractuales
                WHERE id_contrato = v_contrato.id_contrato AND id_edicion = NEW.id_edicion
                  AND tipo_alerta = 'Stock_Minimo_OutOfPrint' AND estado = 'Activa'
            ) THEN
                INSERT INTO alertas_contractuales (id_contrato, id_edicion, tipo_alerta, descripcion)
                VALUES (
                    v_contrato.id_contrato,
                    NEW.id_edicion,
                    'Stock_Minimo_OutOfPrint',
                    'Stock en almacén (' || v_nuevo_stock || ' uds.) cayó por debajo del mínimo contractual (' || v_contrato.stock_minimo_contractual || ' uds.).'
                );
            END IF;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_movimiento_inventario
AFTER INSERT ON movimientos_inventario
FOR EACH ROW EXECUTE FUNCTION fn_procesar_movimiento_inventario();

-- 2. Trigger para crear automáticamente el perfil cuando se registra un usuario en Supabase Auth
CREATE OR REPLACE FUNCTION fn_crear_perfil_usuario()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.perfiles_usuario (id_usuario, nombre_mostrar, rol)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'nombre_mostrar', NEW.email),
        COALESCE(NEW.raw_user_meta_data->>'rol', 'EDITOR')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION fn_crear_perfil_usuario();

-- ============================================================================
-- SEGURIDAD ROW LEVEL SECURITY (RLS) BÁSICA PARA SUPABASE
-- ============================================================================
ALTER TABLE obras ENABLE ROW LEVEL SECURITY;
ALTER TABLE contratos ENABLE ROW LEVEL SECURITY;
ALTER TABLE liquidaciones_semestrales ENABLE ROW LEVEL SECURITY;
ALTER TABLE perfiles_usuario ENABLE ROW LEVEL SECURITY;

-- Personal interno autenticado puede operar; autores solo ven sus propios contratos
CREATE POLICY "Acceso personal interno obras" ON obras FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM perfiles_usuario WHERE id_usuario = auth.uid() AND rol <> 'TITULAR_DERECHOS'));

CREATE POLICY "Autores ven sus obras" ON obras FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM perfiles_usuario pu
        JOIN contrato_participantes cp ON cp.id_titular = pu.id_titular
        JOIN contratos c ON c.id_contrato = cp.id_contrato
        WHERE pu.id_usuario = auth.uid() AND c.id_obra = obras.id_obra
    )
);

CREATE POLICY "Usuarios ven su propio perfil" ON perfiles_usuario FOR SELECT TO authenticated
USING (id_usuario = auth.uid());

-- ============================================================================
-- DATOS DE PRUEBA INICIALES (SEED DATA) PARA VERIFICAR EL FUNCIONAMIENTO
-- ============================================================================
INSERT INTO paises_convenios_fiscales (codigo_iso, nombre_pais, porcentaje_retencion_estandar, aplica_convenio_doble_tributacion)
VALUES
    ('VE', 'Venezuela', 15.00, FALSE),
    ('ES', 'España', 10.00, TRUE),
    ('US', 'Estados Unidos', 30.00, FALSE);

DO $$
DECLARE
    v_pais_es INT;
    v_autor_id UUID := gen_random_uuid();
    v_obra_id UUID := gen_random_uuid();
    v_edicion_id UUID := gen_random_uuid();
    v_contrato_id UUID := gen_random_uuid();
    v_libreria_id UUID := gen_random_uuid();
BEGIN
    SELECT id_pais INTO v_pais_es FROM paises_convenios_fiscales WHERE codigo_iso = 'ES';

    INSERT INTO titulares_derechos (id_titular, id_pais_residencia, nombre_completo, rol_principal, identificacion_fiscal, email)
    VALUES (v_autor_id, v_pais_es, 'Elena Rostova', 'Autor', 'ES-X9876543Z', 'elena.rostova@ejemplo.com');

    INSERT INTO obras (id_obra, titulo, genero, idioma_original, sinopsis)
    VALUES (v_obra_id, 'Crónicas del Orinoco Cuántico', 'Ciencia Ficción', 'Español', 'Novela sobre ingeniería temporal en Guayana.');

    INSERT INTO ediciones (id_edicion, id_obra, isbn, formato, precio_venta_publico, stock_actual_almacen)
    VALUES (v_edicion_id, v_obra_id, '978-980-12-3456-7', 'Tapa dura', 28.5000, 0);

    INSERT INTO contratos (id_contrato, id_obra, codigo_contrato, fecha_firma, fecha_inicio_vigencia, fecha_caducidad, stock_minimo_contractual, porcentaje_reserva_devolucion, meses_retencion_reserva)
    VALUES (v_contrato_id, v_obra_id, 'CTR-2026-001', '2026-01-15', '2026-02-01', '2031-02-01', 200, 15.00, 6);

    INSERT INTO contrato_participantes (id_contrato, id_titular, rol_en_obra, porcentaje_reparto)
    VALUES (v_contrato_id, v_autor_id, 'Autor principal', 100.00);

    -- Escalas progresivas: 8% de 1 a 5000, 10% de 5001 en adelante
    INSERT INTO escalas_regalias (id_contrato, formato_aplicable, canal_venta, rango_ejemplares, porcentaje_regalia)
    VALUES
        (v_contrato_id, 'Tapa dura', 'Nacional', '[1,5001)', 8.00),
        (v_contrato_id, 'Tapa dura', 'Nacional', '[5001,)', 10.00);

    INSERT INTO anticipos_earnout (id_contrato, id_titular, hito_pago, monto_pactado, monto_desembolsado, saldo_pendiente_amortizar, fecha_desembolso, estado)
    VALUES (v_contrato_id, v_autor_id, 'Firma', 5000.0000, 5000.0000, 5000.0000, '2026-01-20', 'Amortizando');

    INSERT INTO librerias_cadenas (id_libreria, razon_social, pais, modalidad_comercial, plazo_devolucion_dias)
    VALUES (v_libreria_id, 'Librerías del Sur C.A.', 'Venezuela', 'Consignación', 90);

    -- Probamos el trigger: ingresan 1.000 libros de imprenta y enviamos 850 en consignación (quedan 150 < 200 mínimo -> dispara alerta automática)
    INSERT INTO movimientos_inventario (id_edicion, tipo_movimiento, cantidad_ejemplares, precio_unitario_neto)
    VALUES (v_edicion_id, 'Ingreso_Produccion', 1000, 6.5000);

    INSERT INTO movimientos_inventario (id_edicion, id_libreria, tipo_movimiento, cantidad_ejemplares, precio_unitario_neto, porcentaje_descuento)
    VALUES (v_edicion_id, v_libreria_id, 'Envio_Consignacion', 850, 17.1000, 40.00);
END $$;
-- =====================================================================
-- 05_estadisticas_partido.sql  -  Reglas para estadisticas por partido
-- Se puede ejecutar varias veces. Ejecutar DESPUES de 01 a 04.
--   psql -U postgres -d proyecto2 -f sql/05_estadisticas_partido.sql
-- Archivo solo ASCII.
-- =====================================================================

-- 1) Funcion para eliminar la estadistica de un jugador en un partido
--    (la app de Java lo hacia con un DELETE directo).
CREATE OR REPLACE FUNCTION public.elimina_estadistica_partido(p_id_partido character varying, p_id_futbolista character varying) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    DELETE FROM estadisticas_partido
    WHERE id_partido = p_id_partido AND id_futbolista = p_id_futbolista;
END;
$$;

-- 2) Solo los jugadores (no los entrenadores) pueden tener estadisticas, y solo en
--    partidos que juega su equipo.
CREATE OR REPLACE FUNCTION public.valida_jugador_en_partido() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_equipo character varying;
    v_tipo character varying;
    v_local character varying;
    v_visitante character varying;
BEGIN
    SELECT id_equipo, tipo INTO v_equipo, v_tipo
    FROM futbolista WHERE id_futbolista = NEW.id_futbolista;

    IF v_tipo IS DISTINCT FROM 'JUGADOR' THEN
        RAISE EXCEPTION 'Solo los jugadores pueden tener estadisticas de partido.';
    END IF;

    SELECT equipo_local, equipo_visitante INTO v_local, v_visitante
    FROM informacion_partido WHERE id_partido = NEW.id_partido;

    IF v_equipo IS DISTINCT FROM v_local AND v_equipo IS DISTINCT FROM v_visitante THEN
        RAISE EXCEPTION 'El jugador % pertenece a %, que no juega este partido.', NEW.id_futbolista, v_equipo;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_valida_jugador_en_partido ON public.estadisticas_partido;
CREATE TRIGGER trigger_valida_jugador_en_partido
    BEFORE INSERT OR UPDATE ON public.estadisticas_partido
    FOR EACH ROW EXECUTE PROCEDURE public.valida_jugador_en_partido();

-- 3) CONSULTA INFORMATIVA (no cambia nada): partidos cuyas asistencias de un equipo
--    superan sus goles. Cada gol tiene como maximo una asistencia, asi que estos
--    datos son sospechosos. Ejecutala si quieres ver cuales son:
-- SELECT id_partido, equipo_local, goles_local, asistencias_local,
--        equipo_visitante, goles_visitante, asistencias_visitante
-- FROM informacion_partido
-- WHERE asistencias_local > goles_local OR asistencias_visitante > goles_visitante;

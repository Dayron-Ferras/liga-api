-- =====================================================================
-- 03_partidos.sql  -  Reglas para partidos
-- Se puede ejecutar varias veces. Ejecutar DESPUÉS de 01 y 02.
--   psql -U postgres -d proyecto2 -f sql/03_partidos.sql
-- =====================================================================

-- 1) La fecha del partido debe estar dentro de su temporada TAMBIÉN al modificarlo.
--    (El trigger original solo se disparaba al insertar.)
DROP TRIGGER IF EXISTS trigger_valida_fecha_partido_upd ON public.partido;
CREATE TRIGGER trigger_valida_fecha_partido_upd
    BEFORE UPDATE OF fecha, id_temporada ON public.partido
    FOR EACH ROW EXECUTE PROCEDURE public.valida_fecha_partido();

-- 2) Goles y asistencias del partido no pueden ser negativos.
ALTER TABLE public.informacion_partido DROP CONSTRAINT IF EXISTS informacion_partido_valores_chk;
ALTER TABLE public.informacion_partido
    ADD CONSTRAINT informacion_partido_valores_chk
    CHECK (goles_local >= 0 AND goles_visitante >= 0
           AND COALESCE(asistencias_local, 0) >= 0 AND COALESCE(asistencias_visitante, 0) >= 0);

-- 3) DATO PENDIENTE DE CONFIRMAR (no se ejecuta solo): el partido PART2 tiene
--    resultado 1-1 y asistencias 1 y 1, pero en informacion_partido los goles
--    figuran como 1-0. Si lo correcto es 1-1, quita los "--" de la línea siguiente:
-- UPDATE public.informacion_partido SET goles_visitante = 1 WHERE id_partido = 'PART2';

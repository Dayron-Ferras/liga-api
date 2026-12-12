-- =====================================================================
-- 06_correccion_datos_y_reglas.sql  -  Correccion de datos y reglas
-- Se puede ejecutar varias veces (cada cambio solo actua si el dato aun
-- esta como estaba). Ejecutar DESPUES de 01 a 05.
--   psql -U postgres -d proyecto2 -f sql/06_correccion_datos_y_reglas.sql
-- Archivo solo ASCII (las tildes de mensajes se escriben con U&'\00XX').
--
-- PARTE A: DATOS CORREGIDOS (cada uno con su justificacion y como deshacerlo)
-- PARTE B: LOGICA (reglas nuevas, reglas corregidas y funciones eliminadas)
-- =====================================================================

-- ---------------------------------------------------------------------
-- PARTE A - DATOS
-- ---------------------------------------------------------------------

-- A1) PART2 (Manchester United vs Liverpool): el resultado decia 1-1 y las asistencias
--     eran 1 y 1, pero los goles figuraban como 1-0. Se deja 1-1.
--     Deshacer: UPDATE informacion_partido SET goles_visitante = 0 WHERE id_partido = 'PART2';
UPDATE public.informacion_partido SET goles_visitante = 1
 WHERE id_partido = 'PART2' AND goles_local = 1 AND goles_visitante = 0;

-- A2) PART11 (FC Barcelona 4-2 PSG): PSG figuraba con 4 asistencias habiendo metido 2 goles
--     (cada gol tiene como maximo una asistencia). Se deja en 2, igual que el equipo local
--     de ese partido, que tiene una asistencia por cada gol (4 y 4).
--     ESTE ES EL UNICO VALOR ELEGIDO POR ESTIMACION: si conoces el real, cambialo aqui.
--     Deshacer: UPDATE informacion_partido SET asistencias_visitante = 4 WHERE id_partido = 'PART11';
--               (antes hay que quitar la restriccion informacion_partido_asistencias_chk)
UPDATE public.informacion_partido SET asistencias_visitante = 2
 WHERE id_partido = 'PART11' AND goles_visitante = 2 AND asistencias_visitante = 4;

-- A3) Real Madrid tenia dos jugadores con el 7 (Vinicius Jr. y Cristiano Ronaldo).
--     Cristiano conserva el 7; Vinicius pasa al 25, que tambien fue suyo en el Real Madrid.
--     Deshacer: no se puede volver a poner el 7 (la regla lo impide a proposito).
UPDATE public.futbolista SET numero = 25
 WHERE id_futbolista = 'JUG001' AND id_equipo = 'Real Madrid' AND numero = 7;

-- A4) El promedio de goles guardado no coincidia con goles/partidos en DEL3, DEF56 y DEL12.
--     Actualizar la fila vuelve a ejecutar el trigger que lo calcula.
UPDATE public.jugador SET goles = goles;

-- A5) El campo "resultado" de cada partido se vuelve a calcular a partir de los goles.
UPDATE public.partido p
   SET resultado = ip.goles_local || '-' || ip.goles_visitante
  FROM public.informacion_partido ip
 WHERE ip.id_partido = p.id_partido
   AND p.resultado IS DISTINCT FROM (ip.goles_local || '-' || ip.goles_visitante);

-- ---------------------------------------------------------------------
-- PARTE B - LOGICA
-- ---------------------------------------------------------------------

-- B1) Las asistencias de un equipo no pueden superar a sus goles (ya con los datos limpios).
ALTER TABLE public.informacion_partido DROP CONSTRAINT IF EXISTS informacion_partido_asistencias_chk;
ALTER TABLE public.informacion_partido
    ADD CONSTRAINT informacion_partido_asistencias_chk
    CHECK (COALESCE(asistencias_local, 0) <= goles_local
       AND COALESCE(asistencias_visitante, 0) <= goles_visitante);

-- B2) partido.resultado se calcula SOLO a partir de los goles, siempre. Asi ya no puede
--     contradecirlos, venga el dato de la API, de la app de Java o de pgAdmin.
CREATE OR REPLACE FUNCTION public.sincroniza_resultado_partido() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    UPDATE partido
       SET resultado = NEW.goles_local || '-' || NEW.goles_visitante
     WHERE id_partido = NEW.id_partido
       AND resultado IS DISTINCT FROM (NEW.goles_local || '-' || NEW.goles_visitante);
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trigger_sincroniza_resultado ON public.informacion_partido;
CREATE TRIGGER trigger_sincroniza_resultado
    AFTER INSERT OR UPDATE OF goles_local, goles_visitante ON public.informacion_partido
    FOR EACH ROW EXECUTE PROCEDURE public.sincroniza_resultado_partido();

-- B3) Numero de camiseta: solo se compara entre JUGADORES. Antes el numero del entrenador
--     tambien contaba, y un entrenador con el 9 impedia que un jugador usara el 9.
CREATE OR REPLACE FUNCTION public.valida_numero_camiseta_equipo() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    existe integer;
BEGIN
    IF NEW.tipo = 'JUGADOR' AND NEW.numero IS NOT NULL THEN
        SELECT COUNT(*) INTO existe
          FROM futbolista
         WHERE id_equipo = NEW.id_equipo
           AND tipo = 'JUGADOR'
           AND numero = NEW.numero
           AND id_futbolista <> NEW.id_futbolista;
        IF existe > 0 THEN
            RAISE EXCEPTION USING MESSAGE = format(U&'El n\00FAmero de camiseta %s ya existe en el equipo %s', NEW.numero, NEW.id_equipo);
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- B4) Funciones eliminadas: daban error siempre (usan columnas que no existen o devuelven
--     tipos que no coinciden) y la app de Java no las usa.
--     La tabla de posiciones y el All Stars que usa Java son tu_funcion_tabla_posiciones y
--     equipo_todos_estrellas_ids, y siguen intactas.
DROP FUNCTION IF EXISTS public.obtener_tabla_posiciones();
DROP FUNCTION IF EXISTS public.equipo_todos_estrellas();
DROP FUNCTION IF EXISTS public.obtener_portero(character varying);
DROP FUNCTION IF EXISTS public.obtener_centrocampista(character varying);
DROP FUNCTION IF EXISTS public.obtener_defensa(character varying);
DROP FUNCTION IF EXISTS public.obtener_estadisticas_jugador_partido(character varying, character varying);
DROP FUNCTION IF EXISTS public.actualiza_estadisticas_partido(character varying, character varying, integer, integer, integer);

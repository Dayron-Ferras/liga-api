-- =====================================================================
-- 04_futbolistas.sql  -  Reglas y funciones para futbolistas
-- Se puede ejecutar varias veces. Ejecutar DESPUES de 01, 02 y 03.
--   psql -U postgres -d proyecto2 -f sql/04_futbolistas.sql
-- Este archivo es solo ASCII a proposito: no depende de la codificacion
-- con la que lo abras (las letras con tilde se escriben como \u00XX).
-- =====================================================================

-- 1) Nombres: letras latinas con tilde, enie, puntos, guiones y apostrofes.
--    Sustituye a la version del script 01 (mismo trigger, regla mas amplia).
CREATE OR REPLACE FUNCTION public.validar_nombre_futbolista_letras() RETURNS trigger
    LANGUAGE plpgsql
    AS $_$
BEGIN
    IF NEW.nombre !~ '^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F][A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F .''-]*$' THEN
        RAISE EXCEPTION 'El nombre del futbolista solo puede contener letras, espacios, puntos, guiones y apostrofes. Valor recibido: %', NEW.nombre;
    END IF;
    RETURN NEW;
END;
$_$;

-- 2) Funciones que la app de Java llama pero NO existian en el backup.
--    La columna se llama "a<N con tilde>os_exp"; se escribe con escape Unicode.
CREATE OR REPLACE FUNCTION public.inserta_entrenador(p_id character varying, p_anios_exp integer) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    INSERT INTO entrenador (id_futbolista, U&"a\00D1os_exp") VALUES (p_id, p_anios_exp);
END;
$$;

CREATE OR REPLACE FUNCTION public.actualiza_entrenador(p_id character varying, p_anios_exp integer) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    UPDATE entrenador SET U&"a\00D1os_exp" = p_anios_exp WHERE id_futbolista = p_id;
END;
$$;

-- 3) La funcion valida_no_negativos existia pero no estaba conectada a ninguna tabla.
--    La conectamos a las tablas de estadisticas de jugadores.
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['jugador', 'delantero', 'centrocampista', 'defensa', 'portero', 'estadisticas_partido'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trigger_valida_no_negativos ON public.%I', t);
        EXECUTE format('CREATE TRIGGER trigger_valida_no_negativos BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE PROCEDURE public.valida_no_negativos()', t);
    END LOOP;
END;
$$;

-- 4) OPCIONAL (no se ejecuta solo): tres jugadores (DEL3, DEF56, DEL12) tienen guardado un
--    promedio de goles que no coincide con goles/partidos. La API ya lo calcula bien al
--    mostrarlo; esta linea corrige tambien el dato guardado. Quita los "--" si quieres:
-- UPDATE public.jugador SET goles = goles;

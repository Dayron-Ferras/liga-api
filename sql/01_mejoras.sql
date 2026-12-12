-- =====================================================================
-- 01_mejoras.sql  -  Correcciones a la base de datos "proyecto2"
-- Es seguro ejecutarlo varias veces (usa CREATE OR REPLACE).
-- No cambia tablas ni borra datos, y la app de Java sigue funcionando.
-- Ejecutar en pgAdmin (Query Tool) conectado a proyecto2, o con:
--   psql -U postgres -d proyecto2 -f sql/01_mejoras.sql
-- =====================================================================

-- 1) Nombres de futbolistas: permitir tildes, ñ, puntos, guiones y apóstrofes
--    (antes "Ronald Araújo" y "Vinicius Jr." no se podían editar).
CREATE OR REPLACE FUNCTION public.validar_nombre_futbolista_letras() RETURNS trigger
    LANGUAGE plpgsql
    AS $_$
BEGIN
    IF NEW.nombre !~ '^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ .''-]*$' THEN
        RAISE EXCEPTION 'El nombre del futbolista solo puede contener letras, espacios, puntos, guiones y apóstrofes. Valor recibido: %', NEW.nombre;
    END IF;
    RETURN NEW;
END;
$_$;

-- 2) Eliminar un equipo: borra sus futbolistas con todo lo que cuelga de ellos
--    (antes fallaba por las llaves foráneas). Si el equipo tiene partidos jugados
--    NO se elimina, para no corromper el historial ni la tabla de posiciones.
CREATE OR REPLACE FUNCTION public.elimina_equipo(p_nombre character varying) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
    r RECORD;
BEGIN
    IF EXISTS (SELECT 1 FROM informacion_partido
               WHERE equipo_local = p_nombre OR equipo_visitante = p_nombre) THEN
        RAISE EXCEPTION 'No se puede eliminar el equipo "%" porque tiene partidos registrados.', p_nombre
            USING ERRCODE = '23503';
    END IF;

    FOR r IN SELECT id_futbolista FROM futbolista WHERE id_equipo = p_nombre LOOP
        PERFORM elimina_futbolista(r.id_futbolista);
    END LOOP;

    DELETE FROM equipo WHERE nombre_equipo = p_nombre;
END;
$$;

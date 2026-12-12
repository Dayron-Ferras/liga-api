-- =====================================================================
-- 02_estadios_temporadas.sql  -  Reglas para estadios y temporadas
-- Se puede ejecutar varias veces. Ejecutar DESPUÉS de 01_mejoras.sql.
--   psql -U postgres -d proyecto2 -f sql/02_estadios_temporadas.sql
-- =====================================================================

-- 1) Renombrar un estadio: la referencia en estadio_partido se actualiza sola.
--    (Antes actualiza_estadio fallaba si el estadio ya tenía partidos.)
ALTER TABLE public.estadio_partido DROP CONSTRAINT IF EXISTS estadio_partido_nombre_estadio_fkey;
ALTER TABLE public.estadio_partido
    ADD CONSTRAINT estadio_partido_nombre_estadio_fkey
    FOREIGN KEY (nombre_estadio) REFERENCES public.estadio(nombre) ON UPDATE CASCADE;

-- 2) Eliminar un estadio: solo si no tiene partidos.
--    (Antes borraba el vínculo y dejaba partidos sin estadio.)
CREATE OR REPLACE FUNCTION public.elimina_estadio(p_nombre character varying) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM estadio_partido WHERE nombre_estadio = p_nombre) THEN
        RAISE EXCEPTION 'No se puede eliminar el estadio "%" porque tiene partidos registrados.', p_nombre
            USING ERRCODE = '23503';
    END IF;
    DELETE FROM estadio WHERE nombre = p_nombre;
END;
$$;

-- 3) Insertar temporada: la fecha de fin debe ser posterior a la de inicio.
CREATE OR REPLACE FUNCTION public.inserta_temporada(id_temporada integer, fecha_inicio date, fecha_fin date) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF fecha_inicio IS NOT NULL AND fecha_fin IS NOT NULL AND fecha_fin <= fecha_inicio THEN
        RAISE EXCEPTION 'La fecha de fin debe ser posterior a la fecha de inicio.';
    END IF;
    INSERT INTO temporada VALUES (id_temporada, fecha_inicio, fecha_fin);
END;
$$;

-- 4) Modificar temporada: fin posterior a inicio y los partidos ya jugados deben seguir dentro del rango.
CREATE OR REPLACE FUNCTION public.actualiza_temporada(p_id_temporada integer, p_fecha_inicio date, p_fecha_fin date) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF p_fecha_inicio IS NOT NULL AND p_fecha_fin IS NOT NULL AND p_fecha_fin <= p_fecha_inicio THEN
        RAISE EXCEPTION 'La fecha de fin debe ser posterior a la fecha de inicio.';
    END IF;

    IF EXISTS (SELECT 1 FROM partido
               WHERE id_temporada = p_id_temporada
                 AND (fecha < p_fecha_inicio OR fecha > p_fecha_fin)) THEN
        RAISE EXCEPTION 'Hay partidos de esta temporada fuera del nuevo rango de fechas.';
    END IF;

    UPDATE temporada SET
        fecha_inicio = p_fecha_inicio,
        fecha_fin = p_fecha_fin
    WHERE id_temporada = p_id_temporada;
END;
$$;

-- 5) Eliminar temporada: solo si no tiene partidos.
--    (Antes intentaba borrar los partidos y fallaba por las llaves foráneas.)
CREATE OR REPLACE FUNCTION public.elimina_temporada(p_id integer) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM partido WHERE id_temporada = p_id) THEN
        RAISE EXCEPTION 'No se puede eliminar la temporada % porque tiene partidos registrados.', p_id
            USING ERRCODE = '23503';
    END IF;
    DELETE FROM temporada WHERE id_temporada = p_id;
END;
$$;

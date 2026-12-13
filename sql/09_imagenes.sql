-- 09: Columna "imagen" (nombre del archivo subido) para equipos, futbolistas y estadios.
-- Es opcional (NULL = sin imagen) y no afecta a las funciones ni a la app de Java.
-- Escrito sin "ADD COLUMN IF NOT EXISTS" para que funcione tambien en PostgreSQL 9.5.
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['equipo', 'futbolista', 'estadio'] LOOP
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                        WHERE table_schema = 'public' AND table_name = t AND column_name = 'imagen') THEN
            EXECUTE format('ALTER TABLE public.%I ADD COLUMN imagen varchar(64)', t);
        END IF;
    END LOOP;
END $$;

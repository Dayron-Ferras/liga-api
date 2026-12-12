-- =====================================================================
-- 07_usuarios.sql  -  Reglas para la tabla de usuarios
-- Se puede ejecutar varias veces. Ejecutar DESPUES de 01 a 06.
--   psql -U postgres -d proyecto2 -f sql/07_usuarios.sql
-- Archivo solo ASCII (las tildes de mensajes se escriben con U&'\00XX').
-- =====================================================================

-- 1) El rol es obligatorio, por defecto USER (el de menos permisos), y solo puede ser ADMIN o USER.
--    Antes podia quedar vacio o tener cualquier texto, y la app de Java fallaba con un rol vacio.
UPDATE public.usuarios SET rol = 'USER' WHERE rol IS NULL;
ALTER TABLE public.usuarios ALTER COLUMN rol SET DEFAULT 'USER';
ALTER TABLE public.usuarios ALTER COLUMN rol SET NOT NULL;
ALTER TABLE public.usuarios DROP CONSTRAINT IF EXISTS usuarios_rol_chk;
ALTER TABLE public.usuarios
    ADD CONSTRAINT usuarios_rol_chk CHECK (rol IN ('ADMIN', 'USER'));

-- 2) El nombre de usuario no se puede repetir ni cambiando mayusculas ("Viko" y "viko").
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_nombre_lower_key ON public.usuarios (lower(nombre));

-- 3) Siempre debe quedar al menos un administrador: no se puede borrar ni degradar al ultimo.
--    Esta regla vive en la base de datos, asi tambien protege a la app de Java y a pgAdmin.
CREATE OR REPLACE FUNCTION public.protege_ultimo_admin() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF OLD.rol = 'ADMIN' AND (TG_OP = 'DELETE' OR NEW.rol IS DISTINCT FROM 'ADMIN') THEN
        IF NOT EXISTS (SELECT 1 FROM usuarios WHERE rol = 'ADMIN' AND id <> OLD.id) THEN
            RAISE EXCEPTION USING MESSAGE = U&'No se puede eliminar ni quitar el rol al \00FAltimo administrador.';
        END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_protege_ultimo_admin ON public.usuarios;
CREATE TRIGGER trigger_protege_ultimo_admin
    BEFORE DELETE OR UPDATE OF rol ON public.usuarios
    FOR EACH ROW EXECUTE PROCEDURE public.protege_ultimo_admin();

-- 08: Fusiona el equipo duplicado "Barcelona" dentro de "FC Barcelona".
-- Es seguro ejecutarlo mas de una vez: si "Barcelona" ya no existe, no hace nada.
-- Todo ocurre en una sola transaccion (si algo falla, no se cambia nada).
--
-- Reglas aplicadas (cambialas aqui si prefieres otras):
--   * Campeonatos: se conserva el MAYOR valor de los dos registros (el de "FC Barcelona" tenia 1/2 y el de "Barcelona" 25/85).
--   * Mascota y provincia: se conservan las de "FC Barcelona".
--   * Jugadores y entrenadores de "Barcelona" pasan a "FC Barcelona". Si el dorsal de un jugador que llega ya lo usa
--     otro jugador de "FC Barcelona", el que llega recibe el primer dorsal libre (los avisos salen como NOTICE).
--   * Los partidos se reasignan al nombre "FC Barcelona". No se borra a ningun jugador ni entrenador.
BEGIN;
DO $$
DECLARE
    r RECORD;
    nuevo_num integer;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM equipo WHERE nombre_equipo = 'Barcelona') THEN
        RAISE NOTICE 'No existe el equipo "Barcelona": no hay nada que fusionar.';
        RETURN;
    END IF;

    -- Si "FC Barcelona" no existe aun, se crea con los datos de "Barcelona"
    INSERT INTO equipo (nombre_equipo, campeonatos_participados, campeonatos_ganados, mascota, provincia)
    SELECT 'FC Barcelona', campeonatos_participados, campeonatos_ganados, mascota, provincia
      FROM equipo WHERE nombre_equipo = 'Barcelona'
    ON CONFLICT (nombre_equipo) DO NOTHING;

    UPDATE equipo d
       SET campeonatos_participados = GREATEST(d.campeonatos_participados, o.campeonatos_participados),
           campeonatos_ganados      = GREATEST(d.campeonatos_ganados, o.campeonatos_ganados)
      FROM equipo o
     WHERE d.nombre_equipo = 'FC Barcelona' AND o.nombre_equipo = 'Barcelona';

    -- Futbolistas: se mueven uno a uno cuidando que no se repita el dorsal entre jugadores.
    -- Primero entran los que no tienen conflicto; los que chocan con un dorsal ya usado van al final.
    FOR r IN SELECT f.id_futbolista, f.nombre, f.tipo, f.numero FROM futbolista f WHERE f.id_equipo = 'Barcelona'
             ORDER BY (f.tipo = 'JUGADOR' AND EXISTS (SELECT 1 FROM futbolista x WHERE x.id_equipo = 'FC Barcelona'
                       AND x.tipo = 'JUGADOR' AND x.numero = f.numero)), f.id_futbolista LOOP
        nuevo_num := r.numero;
        IF r.tipo = 'JUGADOR' AND r.numero IS NOT NULL AND EXISTS (
            SELECT 1 FROM futbolista WHERE id_equipo = 'FC Barcelona' AND tipo = 'JUGADOR' AND numero = r.numero
        ) THEN
            SELECT n INTO nuevo_num FROM generate_series(1, 99) n
             WHERE NOT EXISTS (SELECT 1 FROM futbolista WHERE id_equipo = 'FC Barcelona' AND tipo = 'JUGADOR' AND numero = n)
             ORDER BY n LIMIT 1;
            RAISE NOTICE 'Dorsal repetido: % (%) pasa del % al %.', r.nombre, r.id_futbolista, r.numero, nuevo_num;
        END IF;
        UPDATE futbolista SET id_equipo = 'FC Barcelona', numero = nuevo_num WHERE id_futbolista = r.id_futbolista;
    END LOOP;

    UPDATE informacion_partido SET equipo_local = 'FC Barcelona' WHERE equipo_local = 'Barcelona';
    UPDATE informacion_partido SET equipo_visitante = 'FC Barcelona' WHERE equipo_visitante = 'Barcelona';

    DELETE FROM equipo WHERE nombre_equipo = 'Barcelona';
    RAISE NOTICE 'Fusion completada: "Barcelona" ahora es "FC Barcelona".';
END $$;
COMMIT;

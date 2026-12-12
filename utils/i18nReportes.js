// Textos de los reportes en PDF. El idioma se elige con ?lang=es|en (por defecto es).
const TEXTOS = {
  es: {
    generado: 'Generado el', pagina: 'Página', de: 'de', sinDatos: 'No hay datos para mostrar.',
    temporada: 'Temporada', equipo: 'Equipo', jugador: 'Jugador', posicion: 'Posición', numero: 'N.º',
    fecha: 'Fecha', local: 'Local', visitante: 'Visitante', resultado: 'Resultado', estadio: 'Estadio',
    posiciones: 'Tabla de posiciones', pos: 'Pos', pj: 'PJ', g: 'G', e: 'E', p: 'P', gf: 'GF', gc: 'GC', dg: 'DG', pts: 'Pts',
    leyendaPosiciones: 'PJ: jugados, G: ganados, E: empatados, P: perdidos, GF/GC: goles a favor/en contra, DG: diferencia, Pts: puntos.',
    allStars: 'Equipo All Stars', puntuacion: 'Puntuación',
    criterioAllStars: 'Criterio: portero (atajadas − goles encajados), defensas (entradas + bloqueos), centrocampistas (pases completos + intercepciones), delanteros (tiros a puerta + goles).',
    PORTERO: 'Portero', DEFENSA: 'Defensa', CENTROCAMPISTA: 'Centrocampista', DELANTERO: 'Delantero',
    estadoEquipo: 'Estado del equipo', datosGenerales: 'Datos generales', provincia: 'Provincia', mascota: 'Mascota',
    campeonatos: 'Campeonatos (ganados / participados)', entrenador: 'Entrenador', aniosExp: 'años de experiencia',
    sinEntrenador: 'Sin entrenador registrado', plantilla: 'Plantilla', balance: 'Balance de partidos', partidos: 'Partidos',
    goles: 'Goles', asistencias: 'Asist.', maxGoleador: 'Máximo goleador', todas: 'todas',
    partidosReporte: 'Reporte de partidos', filtros: 'Filtros', sinFiltros: 'sin filtros', total: 'Total de partidos',
    asuntoCorreo: 'Reporte de la Liga de Fútbol', cuerpoCorreo: 'Adjunto encontrarás el reporte solicitado en formato PDF.'
  },
  en: {
    generado: 'Generated on', pagina: 'Page', de: 'of', sinDatos: 'There is no data to show.',
    temporada: 'Season', equipo: 'Team', jugador: 'Player', posicion: 'Position', numero: 'No.',
    fecha: 'Date', local: 'Home', visitante: 'Away', resultado: 'Result', estadio: 'Stadium',
    posiciones: 'League table', pos: 'Pos', pj: 'P', g: 'W', e: 'D', p: 'L', gf: 'GF', gc: 'GA', dg: 'GD', pts: 'Pts',
    leyendaPosiciones: 'P: played, W: won, D: drawn, L: lost, GF/GA: goals for/against, GD: goal difference, Pts: points.',
    allStars: 'All Stars team', puntuacion: 'Score',
    criterioAllStars: 'Criteria: goalkeeper (saves − goals conceded), defenders (tackles + blocks), midfielders (completed passes + interceptions), forwards (shots on target + goals).',
    PORTERO: 'Goalkeeper', DEFENSA: 'Defender', CENTROCAMPISTA: 'Midfielder', DELANTERO: 'Forward',
    estadoEquipo: 'Team status', datosGenerales: 'General information', provincia: 'Province', mascota: 'Mascot',
    campeonatos: 'Championships (won / played)', entrenador: 'Coach', aniosExp: 'years of experience',
    sinEntrenador: 'No coach registered', plantilla: 'Squad', balance: 'Match record', partidos: 'Matches',
    goles: 'Goals', asistencias: 'Assists', maxGoleador: 'Top scorer', todas: 'all',
    partidosReporte: 'Matches report', filtros: 'Filters', sinFiltros: 'no filters', total: 'Total matches',
    asuntoCorreo: 'Football League report', cuerpoCorreo: 'Please find the requested report attached as a PDF.'
  }
}

export const IDIOMAS = Object.keys(TEXTOS)
export const traductor = (lang = 'es') => (clave) => (TEXTOS[lang] ?? TEXTOS.es)[clave] ?? clave

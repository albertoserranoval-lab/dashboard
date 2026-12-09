// Frases propias, en tono tranquilo. La del día se elige según la fecha.
export const QUOTES = [
  'Una página cada día también acaba siendo un libro.',
  'Lo que hoy cuesta entender, la semana que viene tendrá nombre.',
  'Empieza por lo pequeño. Suele ser suficiente para seguir.',
  'No todo es urgente. Decidir qué lo es ya es trabajo hecho.',
  'La concentración se parece más a una habitación ordenada que a un esfuerzo.',
  'Anota la duda. Mañana pesará menos y sabrás por dónde empezar.',
  'Descansar a tiempo forma parte del plan.',
  'Un rato atento vale más que una tarde a medias.',
  'Cerrar algo, aunque sea pequeño, deja sitio para pensar.',
  'El orden no es el objetivo; es lo que te permite mirar el objetivo.',
  'Releer lo que ya sabes también es avanzar.',
  'Las cosas largas se hacen con tardes cortas.',
  'Hay días de producir y días de entender. Los dos cuentan.',
  'Pon la fecha. Lo que tiene lugar en la semana deja de rondar la cabeza.',
  'Preguntar a tiempo ahorra páginas.',
  'La constancia rara vez hace ruido.',
  'Haz primero la versión sencilla.',
  'Un margen en blanco no es tiempo perdido.',
  'Lo difícil se vuelve familiar cuando se visita a menudo.',
  'Hoy basta con dejarlo un poco más claro que ayer.',
  'Termina la frase antes de abrir otra pestaña.',
  'Planificar es hacerle un favor a quien serás el jueves.',
  'Quien escribe lo que ha hecho descubre que no ha sido poco.',
  'Se puede ir despacio y no detenerse.',
  'Deja preparado el primer paso de mañana.',
  'No hace falta ganas para sentarse; a veces llegan después.',
  'Explicarlo con tus palabras es la mejor forma de comprobarlo.',
  'Menos frentes abiertos, más cabeza en cada uno.',
  'La curiosidad aguanta más que la disciplina; conviene cuidarla.',
  'Revisar no es volver atrás, es afirmar el suelo.',
  'Un buen cuaderno guarda también lo que aún no sabes.',
];

export function quoteIndex(date = new Date()) {
  const day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())) / 86400000);
  return ((day % QUOTES.length) + QUOTES.length) % QUOTES.length;
}

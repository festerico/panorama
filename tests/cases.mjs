// Hechos INVENTADOS (países y personas ficticios) para medir agrupación y comparación sin depender de noticias reales.
// Cada artículo: [idioma, medio, titular, resumen]. "grupo" identifica el hecho al que pertenece.
const A = (grupo, language, source, title, summary) => ({ grupo, language, source, title, summary, link: `https://${source.toLowerCase().replace(/\W/g, '')}.example/${grupo}`, topics: [] });

export const articles = [
  // 1. Acuerdo de pesca entre dos países ficticios (4 medios, 3 idiomas)
  A('pesca', 'es', 'Medio A', 'Carvania y Belmora firman un acuerdo de pesca por diez años', 'La presidenta Elena Ruiz y el canciller Tomás Weiss firmaron en Puerto Alto un pacto que fija cuotas anuales de 40.000 toneladas. Los pescadores artesanales no fueron consultados.'),
  A('pesca', 'en', 'Medio B', 'Carvania, Belmora sign decade-long fishing deal', 'President Elena Ruiz and Foreign Minister Tomás Weiss signed the pact in Puerto Alto, setting annual quotas of 40,000 tonnes. Industry groups welcomed the agreement.'),
  A('pesca', 'pt', 'Medio C', 'Carvânia e Belmora assinam acordo de pesca de dez anos', 'A presidente Elena Ruiz assinou em Puerto Alto o pacto, com cotas anuais de 40 mil toneladas. Ambientalistas criticaram a falta de estudos de impacto.'),
  A('pesca', 'es', 'Medio D', 'Gobierno de Carvania cede aguas a Belmora, denuncian pescadores', 'Cooperativas de pescadores artesanales denunciaron que el acuerdo firmado en Puerto Alto por Elena Ruiz entrega recursos sin consulta previa.'),
  // 2. Huelga de transporte (caso trampa: misma ciudad y tema que la 3, otro hecho)
  A('huelga', 'es', 'Medio A', 'Paro de colectivos en Valdora paraliza la ciudad por 24 horas', 'El sindicato de choferes exige un aumento del 30% y rechazó la oferta del 18% de las empresas. El servicio se normalizará mañana.'),
  A('huelga', 'en', 'Medio B', 'Valdora bus strike halts city for a day over pay dispute', 'Drivers union rejected an 18% raise offer and demands 30%. Companies say service resumes tomorrow.'),
  A('huelga', 'es', 'Medio D', 'Choferes de Valdora paran: los usuarios, los más perjudicados', 'El paro de 24 horas por el reclamo salarial del 30% dejó a miles de personas sin transporte; las empresas ofrecieron 18%.'),
  // 3. Otro hecho en la misma ciudad (no debe unirse al anterior)
  A('metro', 'es', 'Medio A', 'Valdora inaugura la primera línea de subte tras ocho años de obras', 'La línea 1 conectará el puerto con el centro y costó 2.100 millones de dólares, según el intendente Bruno Sáenz.'),
  A('metro', 'en', 'Medio B', 'Valdora opens its first subway line after eight years of construction', 'Mayor Bruno Sáenz said the line linking the port and downtown cost $2.1 billion.'),
  // 4. Cobertura con diferencia de léxico y omisión plantada
  A('ley', 'es', 'Medio A', 'El Congreso de Nordia aprueba la reforma laboral con 142 votos', 'La ley flexibiliza las indemnizaciones y crea un régimen de contratación para jóvenes. La oposición denunció una "pérdida de derechos".'),
  A('ley', 'en', 'Medio B', 'Nordia lawmakers pass labor modernization bill, 142 votes in favor', 'The bill updates severance rules and creates a youth hiring regime. Business groups said it will create jobs.'),
  A('ley', 'es', 'Medio D', 'Nordia: el Congreso aprobó la "ley de precarización laboral" con 142 votos', 'Sindicatos convocaron a un paro general contra la reforma, que reduce indemnizaciones.'),
  // 5. Nota suelta (no debe agruparse con nada)
  A('suelto', 'en', 'Medio B', 'Scientists in Quellmar identify new deep-sea coral species', 'A research team announced the discovery of a coral species living below 3,000 meters.'),
  A('suelto', 'es', 'Medio D', 'El club Deportivo Marlén ganó el torneo local en penales', 'El equipo se impuso 5 a 4 tras empatar sin goles.')
];

// Agrupación esperada: conjuntos de índices (en `articles`) que deben quedar juntos. El resto debe quedar fuera de todo grupo.
export const expectedGroups = ['pesca', 'huelga', 'metro', 'ley'].map(g => articles.map((a, i) => a.grupo === g ? i : -1).filter(i => i >= 0));

// Hechos que la comparación debe encontrar. `en`: grupo, `todos`: índices relativos al grupo que lo informan.
// `palabras`: alguna de ellas debe aparecer en la afirmación. Las ausencias plantadas se evalúan con `todos`.
export const facts = [
  { grupo: 'pesca', palabras: ['40.000', '40 mil', '40,000'], todos: [0, 1, 2] },
  { grupo: 'pesca', palabras: ['consult'], todos: [0, 3] },
  { grupo: 'huelga', palabras: ['30%'], todos: [0, 1, 2] },
  { grupo: 'huelga', palabras: ['18%'], todos: [0, 1, 2] },
  { grupo: 'ley', palabras: ['142'], todos: [0, 1, 2] },
  { grupo: 'ley', palabras: ['paro', 'strike'], todos: [2] }
];

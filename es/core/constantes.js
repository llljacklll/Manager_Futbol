// FASE 1 — core/constantes.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Constantes base del motor: nombres/apellidos procedurales, paleta de colores, posiciones, pesos de atributos y tipos de lesión.
// Procede del monolítico engine.js (misma lógica, paridad verificada por tests).
const APELLIDOS = ["García","Martínez","López","Sánchez","Pérez","Gómez","Fernández","Ruiz","Díaz","Moreno","Álvarez","Romero","Navarro","Torres","Domínguez","Vázquez","Ramos","Gil","Serrano","Blanco","Molina","Morales","Ortega","Delgado","Castro","Ortiz","Rubio","Marín","Sanz","Iglesias","Medina","Garrido","Cortés","Castillo","Santos","Lozano","Guerrero","Cano","Prieto","Méndez","Cruz","Calvo","Gallego","Vidal","León","Herrera","Peña","Flores","Cabrera","Campos","Vega","Fuentes","Carrasco","Díez","Caballero","Nieto","Reyes","Aguilar","Pascual","Herrero","Montero","Lobato","Ibarra","Soler","Bernal","Salas","Marcos","Carbajo","Cadenas","Freire","Fuster","Requena","Buendía","Planelles","Iborra","Tena","Chust","Villalba","Arruabarrena","Etxeberria","Zubiri","Guridi","Iturbe","Olaizola","Bengoetxea","Zaldua","Elustondo","Zubeldia","Aguirreche","Barrenetxea","Galarreta","Sancet","Vivian","Paredes","Jauregi","Prados","Serrano","Lucena","Alarcón","Vera","Bustos","Carmona","Bautista","Riquelme","Marín","España","Cifuentes","Castaño","Robles","Rosillo","Vílchez","Pereira","González","Barrios","Quintana","Ocampo","Mancuello","Acuña","Palacios","Correa","Villa","Ñíguez","Cazorla","Mata","Silva","Torreira","Vallejo","Hernández","Bellerín","Ceballos","Llorente","Morata","Olmo","Baena","Gutiérrez","Suárez","Trincão","Vinha","Costa","Ferreira","Da Silva","Nascimento","Oliveira","Cardoso","Fernandes","Gonçalves","Machado","Souza","Sant'Anna"];

const DIAS_ANIO = 365;

const DIAS_TEMPORADA = 300;

const NOMBRES = ["Álvaro","Sergio","Iker","Mikel","Pablo","Adrián","Diego","Mario","Javier","Marcos","Rubén","Iván","Hugo","Daniel","Alejandro","Jorge","Ángel","Carlos","Jesús","Adri","Unai","Asier","Jon","Aitor","Gaizka","Nico","Borja","Raúl","David","Gonzalo","Pau","Sergi","Marc","Gerard","Arnau","Oriol","Fran","Manu","Javi","Kike","Toni","Luis","Antonio","Manuel","José","Pedro","Juan","Dani","Iñaki","Ander","Eneko","Mateo","Bruno","Alex","Samu","Ismael","Víctor","Roberto","Brais","Iago","Yuri","Saúl","Édgar","Óscar","Aarón","Isaac","Bryan","Jason","Thiago","Mateus","Rodrigo","Brahim","Youssef","Amar","Hamza","Moussa","Ibrahim","Kelechi","Emeka","Pape","Mamadou","Lamine","Ansu","Abde","Zakaria","Enzo","Valentín","Facundo","Nahuel","Agustín","Matías","Exequiel"];

const PALETA = [
  ["#a50044","#004d98"],["#ffffff","#000000"],["#e30613","#003f8a"],["#005cA8","#ffffff"],
  ["#fee2b3","#0053a0"],["#d20000","#000000"],["#0a4f9e","#f4c400"],["#008c45","#ffffff"],
  ["#7a1b2f","#f0c419"],["#1b3c6e","#e8e8e8"],["#5c2d91","#f5f5f5"],["#c8102e","#1d3557"],
];

const PESOS_MEDIA = {
  POR: { reflejos:0.55, pase:0.10, defensa:0.15, fisico:0.20 },
  LD:  { ritmo:0.20, defensa:0.35, fisico:0.20, pase:0.15, regate:0.10 },
  LI:  { ritmo:0.20, defensa:0.35, fisico:0.20, pase:0.15, regate:0.10 },
  DFC: { ritmo:0.12, defensa:0.42, fisico:0.28, pase:0.12, regate:0.06 },
  MCD: { ritmo:0.08, pase:0.32, defensa:0.28, fisico:0.17, regate:0.10, tiro:0.05 },
  MC:  { ritmo:0.10, pase:0.35, regate:0.22, tiro:0.12, defensa:0.14, fisico:0.07 },
  MP:  { ritmo:0.12, pase:0.33, regate:0.28, tiro:0.18, defensa:0.05, fisico:0.04 },
  EI:  { ritmo:0.22, regate:0.30, tiro:0.24, pase:0.14, defensa:0.04, fisico:0.06 },
  ED:  { ritmo:0.22, regate:0.30, tiro:0.24, pase:0.14, defensa:0.04, fisico:0.06 },
  DC:  { ritmo:0.14, tiro:0.40, regate:0.20, pase:0.08, fisico:0.18 },
};

const POSICIONES = ["POR","LD","DFC","LI","MCD","MC","MP","EI","ED","DC"];

const POS_AFIN = {
  POR: [],
  LD: ["LI","MC","ED"], LI: ["LD","MC","EI"],
  DFC: ["LD","LI","MCD"], MCD: ["MC","DFC"],
  MC: ["MCD","MP"], MP: ["MC","EI","ED"],
  EI: ["ED","MP","LI"], ED: ["EI","MP","LD"],
  DC: ["MP","EI","ED"],
};
// pesos de atributos por posición (misma base que v1.2, adaptada)

const POS_LINEA = { POR:0, LD:1, DFC:1, LI:1, MCD:2, MC:2, MP:2, EI:3, ED:3, DC:3 };

const POS_NOMBRE = { POR:"Portero", LD:"Lateral derecho", DFC:"Defensa central", LI:"Lateral izquierdo",
  MCD:"Pivote defensivo", MC:"Mediocentro", MP:"Mediapunta", EI:"Extremo izquierdo", ED:"Extremo derecho", DC:"Delantero centro" };
// afinidad: distancia de línea + compatibilidad específica

const TIPOS_LESION = [
  { tipo: "Sobrecarga", min: 3, max: 8, p: 0.30 },
  { tipo: "Distensión muscular", min: 8, max: 18, p: 0.25 },
  { tipo: "Distensión de isquios", min: 14, max: 35, p: 0.14 },
  { tipo: "Esguince de tobillo", min: 10, max: 25, p: 0.14 },
  { tipo: "Lesión de ligamentos", min: 120, max: 240, p: 0.06 },
  { tipo: "Fractura", min: 45, max: 90, p: 0.06 },
  { tipo: "Conmoción cerebral", min: 4, max: 12, p: 0.05 },
];

export { APELLIDOS, DIAS_ANIO, DIAS_TEMPORADA, NOMBRES, PALETA, PESOS_MEDIA, POSICIONES, POS_AFIN, POS_LINEA, POS_NOMBRE, TIPOS_LESION };

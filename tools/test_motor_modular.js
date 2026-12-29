// Pruebas modulares del motor: F7-F12 y F17-F19.
// Ejecuta directamente es/: no carga monolitos ni utiliza vm.
"use strict";

const path = require("path");
const RAIZ = path.join(__dirname, "..");

let fallos = 0;

function check(ok, mensaje) {
  console.log("  " + (ok ? "✓ " : "✗ ") + mensaje);
  if (!ok) fallos++;
}

function conAleatoriedad(valor, fn) {
  const original = Math.random;
  Math.random = () => valor;
  try {
    return fn();
  } finally {
    Math.random = original;
  }
}

function prepararPresupuesto(club) {
  club.dinero = 100000;
  club.presupuestoFichajes = 100000;
  club.presupuestoSalarial = 100000;
}

async function main() {
  const [core, temporada, fichajes, futbol, datos] = await Promise.all([
    import(path.join(RAIZ, "es/core/index.js")),
    import(path.join(RAIZ, "es/temporada/index.js")),
    import(path.join(RAIZ, "es/fichajes/index.js")),
    import(path.join(RAIZ, "es/futbol/index.js")),
    import(path.join(RAIZ, "es/datos/index.js"))
  ]);

  const JG = core.JG;

  console.log("=== INICIALIZACIÓN MODULAR ===");
  temporada.nuevaPartida({ equipoUsuarioNombre: "Real Madrid" });

  const comprador = JG.clubes[JG.clubUsuario];

  check(!!comprador, "partida modular iniciada");
  if (!comprador) throw new Error("No existe el club usuario");

  prepararPresupuesto(comprador);
  JG.dia = 10;

  // ==========================================================
  // F7. MERCADO Y FICHAJES
  // ==========================================================

  console.log("\n=== F7. Mercado y fichajes ===");

  const mercado = Object.values(JG.jugadores).filter(j =>
    !j.canterano &&
    j.clubId !== JG.clubUsuario &&
    j.cedidoA == null
  );

  const libres = Object.values(JG.jugadores).filter(j =>
    j.clubId == null
  );

  check(mercado.length > 1000,
    "mercado con más de 1.000 jugadores (" + mercado.length + ")");
  check(libres.length >= 40,
    "al menos 40 agentes libres (" + libres.length + ")");

  const candidatos = mercado.filter(j => {
    const vendedor = j.clubId != null ? JG.clubes[j.clubId] : null;
    return vendedor &&
      vendedor.id !== comprador.id &&
      !vendedor.soloGestion &&
      vendedor.plantilla.includes(j.id);
  });

  // F7-A: pago directo de cláusula.
  const objetivoClausula = candidatos.find(j => j.clausula > 0);

  if (!objetivoClausula) {
    check(false, "existe un jugador con cláusula para probar el fichaje directo");
  } else {
    prepararPresupuesto(comprador);

    const sueldo = fichajes.sueldoPide(objetivoClausula, comprador) * 1.10;
    const vendedor = JG.clubes[objetivoClausula.clubId];

    const resultado = temporada.ofertaUsuarioAJugador(
      objetivoClausula.id,
      objetivoClausula.clausula,
      sueldo,
      4,
      false
    );

    check(resultado.ok,
      "fichaje directo mediante cláusula: " + resultado.msg);

    check(comprador.plantilla.includes(objetivoClausula.id),
      "el jugador con cláusula entra en la plantilla");

    check(objetivoClausula.contrato === 4 * 365,
      "el fichaje directo conserva los cuatro años de contrato");

    check(!vendedor.plantilla.includes(objetivoClausula.id),
      "el jugador sale de la plantilla del vendedor");
  }

  // F7-B: acuerdo con el club y negociación posterior con el jugador.
  const objetivoNormal = candidatos.find(j =>
    j.clausula <= 0 &&
    (!objetivoClausula || j.id !== objetivoClausula.id)
  );

  if (!objetivoNormal) {
    check(false, "existe un jugador sin cláusula para probar la negociación normal");
  } else {
    prepararPresupuesto(comprador);

    const vendedor = JG.clubes[objetivoNormal.clubId];

    // Preparar una oferta superior al precio solicitado, con margen
    // suficiente para posibles efectos de rumores.
    const precio = fichajes.precioSolicitado(
      objetivoNormal,
      vendedor,
      comprador
    ) * 2;

    const sueldo = fichajes.sueldoPide(
      objetivoNormal,
      comprador
    ) * 1.10;

    const faseClub = temporada.ofertaUsuarioAJugador(
      objetivoNormal.id,
      precio,
      sueldo,
      3,
      false
    );

    check(faseClub.ok && faseClub.faseJugador,
      "el club vendedor acepta y habilita la fase del jugador");

    if (faseClub.ok && faseClub.faseJugador) {
      const negociacion = JG.negociaciones[objetivoNormal.id];
      const sueldoExigido = negociacion && negociacion.sueldoPide;

      check(Number.isFinite(sueldoExigido) && sueldoExigido > 0,
        "la negociación registra una exigencia salarial válida");

      const sueldoFinal = sueldoExigido * 1.10;

      const faseJugador = fichajes.negociarContratoJugador(
        objetivoNormal.id,
        sueldoFinal,
        3,
        false
      );

      check(faseJugador.ok,
        "el jugador acepta el contrato: " + faseJugador.msg);

      check(comprador.plantilla.includes(objetivoNormal.id),
        "el fichaje normal termina en la plantilla del usuario");

      check(objetivoNormal.contrato === 3 * 365,
        "el fichaje normal conserva los tres años de contrato");

      check(!vendedor.plantilla.includes(objetivoNormal.id),
        "el jugador sale de la plantilla del vendedor");
    } else {
      check(false, "no se puede comprobar la fase contractual porque el club no aceptó");
    }
  }

  // ==========================================================
  // F8. OJEADORES Y CANTERA
  // ==========================================================

  console.log("\n=== F8. Ojeadores y cantera ===");

  prepararPresupuesto(comprador);
  JG.informeOjeador = null;

  let busqueda;

  // Aleatoriedad
  conAleatoriedad(0, () => {
    busqueda = temporada.buscarCanterano(
      JG.clubUsuario,
      "Cataluña",
      "DC"
    );
  });

  check(busqueda && busqueda.ok && busqueda.pendiente,
    "se inicia la búsqueda de un delantero");

  const pendiente = comprador._busquedaEnCurso;

  check(!!pendiente &&
    pendiente.hasta - JG.dia >= 3 &&
    pendiente.hasta - JG.dia <= 6,
    "la búsqueda tarda entre tres y seis días");

  if (pendiente) {
    const segunda = temporada.buscarCanterano(
      JG.clubUsuario,
      "Madrid",
      "DC"
    );

    check(!segunda.ok,
      "se rechaza una segunda búsqueda mientras hay otra activa");

    // Resolver justo en el vencimiento, sin simular jornadas completas.
    JG.dia = pendiente.hasta;

    conAleatoriedad(0, () => {
      temporada.resolverBusquedaOjeadores();
    });
  }

  const informe = JG.informeOjeador;
  const encontrado = informe && informe.datos;

  check(!!encontrado,
    "el ojeador genera un informe con un jugador");

  if (encontrado) {
    check(encontrado.potencialEstimado >= 50,
      "el potencial estimado es válido (" + encontrado.potencialEstimado + ")");

    const jugador = JG.jugadores[encontrado.id];
    const dineroAntes = comprador.dinero;

    check(!!jugador && jugador.clubId == null,
      "el jugador descubierto todavía no pertenece al club");

    const fichaje = temporada.ficharCanteranoEncontrado(
      JG.clubUsuario,
      encontrado.id
    );

    check(fichaje.ok,
      "se paga la prima y se ficha al canterano");

    check(comprador.cantera.includes(encontrado.id),
      "el jugador queda inscrito en la cantera");

    check(jugador.clubId === comprador.id,
      "el canterano queda vinculado al club");

    check(comprador.dinero < dineroAntes,
      "la prima de formación se descuenta del dinero del club");
  }

  // Segunda búsqueda: probar el camino de informe sin hallazgo.
  JG.informeOjeador = null;
  let busquedaFallida;

  conAleatoriedad(0.999, () => {
    busquedaFallida = temporada.buscarCanterano(
      JG.clubUsuario,
      "Galicia",
      "POR"
    );

    if (busquedaFallida.ok && comprador._busquedaEnCurso) {
      JG.dia = comprador._busquedaEnCurso.hasta;
      temporada.resolverBusquedaOjeadores();
    }
  });

  check(busquedaFallida && busquedaFallida.ok,
    "se puede iniciar una nueva búsqueda tras resolver la anterior");

  check(!!JG.informeOjeador && JG.informeOjeador.datos === null,
    "una búsqueda sin hallazgo devuelve un informe vacío");


  // ==========================================================
  // F9. INSTALACIONES
  // ==========================================================

  console.log("\n=== F9. Instalaciones ===");

  const mejora = temporada.mejorarInstalacion(
    JG.clubUsuario,
    "tienda"
  );

  check(mejora.ok,
    "se inicia la mejora de la tienda: " + mejora.msg);

  const obraTienda = comprador.obras.find(o => o.tipo === "tienda");

  check(!!obraTienda &&
    obraTienda.diasRestantes > 0 &&
    obraTienda.diasRestantes === obraTienda.diasTotal,
    "la obra registra correctamente su duración");

  // ==========================================================
  // F10. FILIAL, POLIVALENCIA Y FORMA
  // ==========================================================

  console.log("\n=== F10. Filial, polivalencia y forma ===");

  let duplicadosFilial = 0;

  for (const club of Object.values(JG.clubes)) {
    if (!club.filialId || !JG.clubes[club.filialId]) continue;

    const idsPrimerEquipo = new Set(club.plantilla);

    for (const id of JG.clubes[club.filialId].plantilla) {
      if (idsPrimerEquipo.has(id)) duplicadosFilial++;
    }
  }

  check(duplicadosFilial === 0,
    "no hay jugadores duplicados entre primer equipo y filial");

  const polivalentes = Object.values(JG.jugadores).filter(j =>
    Array.isArray(j.posicionesAlt) && j.posicionesAlt.length > 0
  );

  check(polivalentes.length > 500,
    "hay más de 500 jugadores polivalentes (" + polivalentes.length + ")");

  const posicionesInvalidas = polivalentes.filter(j =>
    j.posicionesAlt.some(pos => !core.POSICIONES.includes(pos))
  );

  check(posicionesInvalidas.length === 0,
    "todas las posiciones secundarias pertenecen al catálogo");

  const formasInvalidas = Object.values(JG.jugadores).filter(j =>
    !Number.isFinite(j.forma) || j.forma < 0 || j.forma > 100
  );

  check(formasInvalidas.length === 0,
    "la forma de todos los jugadores está entre 0 y 100");

  const polivalente = polivalentes.find(j => j.clubId != null);

  if (polivalente) {
    const factor = futbol.factorPosicion(
      polivalente,
      polivalente.posicionesAlt[0]
    );

    check(factor === 1,
      "una posición secundaria compatible tiene factor 1");
  } else {
    check(false, "existe un jugador polivalente vinculado a un club");
  }

  const filialUsuario = comprador.filialId
    ? JG.clubes[comprador.filialId]
    : null;

  if (filialUsuario && filialUsuario.plantilla.length > 0) {
    const jugadorFilial = JG.jugadores[filialUsuario.plantilla[0]];

    if (!jugadorFilial) {
      check(false, "el primer jugador del filial existe en el registro global");
    } else {
      const subida = temporada.subirAlPrimerEquipo(
        JG.clubUsuario,
        jugadorFilial.id
      );

      check(subida.ok &&
        comprador.plantilla.includes(jugadorFilial.id) &&
        !filialUsuario.plantilla.includes(jugadorFilial.id),
        "el jugador sube del filial al primer equipo");

      check(jugadorFilial.delFilial === true,
        "el jugador subido queda marcado como procedente del filial");

      const bajada = temporada.bajarAlFilial(
        JG.clubUsuario,
        jugadorFilial.id
      );

      check(bajada.ok &&
        filialUsuario.plantilla.includes(jugadorFilial.id),
        "el jugador puede regresar al filial");

      const segundaSubida = temporada.subirAlPrimerEquipo(
        JG.clubUsuario,
        jugadorFilial.id
      );

      const fijacion = temporada.fijarEnPrimerEquipo(
        JG.clubUsuario,
        jugadorFilial.id
      );

      const bajadaTrasFijar = temporada.bajarAlFilial(
        JG.clubUsuario,
        jugadorFilial.id
      );

      check(segundaSubida.ok && fijacion.ok,
        "el jugador puede quedar fijado en el primer equipo");

      check(jugadorFilial.fijoPrimero === true && !bajadaTrasFijar.ok,
        "un jugador fijado no puede regresar al filial");
    }
  } else {
    check(false,
      "el club usuario tiene una filial con jugadores para probar los movimientos");
  }

  // F11. AGENTES LIBRES REALES
  // ==========================================================

  console.log("\n=== F11. Agentes libres reales ===");

  const nombresReales = new Set(datos.LIBRES_2026.map(j => j[0]));

  const libresReales = Object.values(JG.jugadores).filter(j =>
    j.clubId == null && nombresReales.has(j.nombre)
  );

  check(libresReales.length >= 20,
    "hay al menos 20 agentes libres reales (" + libresReales.length + ")");

  const vlahovic = Object.values(JG.jugadores).find(j =>
    j.clubId == null && j.nombre === "Dušan Vlahović"
  );

  check(!!vlahovic && vlahovic.mediaBase >= 80,
    "Dušan Vlahović está disponible con media 80 o superior");

  const salah = Object.values(JG.jugadores).find(j =>
    j.clubId == null && j.nombre === "Mohamed Salah"
  );

  check(!!salah && fichajes.sueldoPide(salah, comprador) > 5,
    "Mohamed Salah tiene una exigencia salarial superior a 5");

{
  console.log("\n=== F12. Cesiones y entrenamiento ===");

  const cedidoPropio = Object.values(JG.jugadores).find(
    j => j.cedidoDe === comprador.id && j.cedidoA != null && j.cedidoA > 0
  );

  if (cedidoPropio) {
    const coste = temporada.costeRecuperarCedido(cedidoPropio, comprador);
    const r = temporada.recuperarCedido(comprador.id, cedidoPropio.id);
    check(r.ok && coste > 0, "cedido recuperado pagando " + coste);
    check(comprador.plantilla.includes(cedidoPropio.id), "cedido vuelve a mi plantilla");
  } else {
    check(true, "sin cedidos propios que recuperar al inicio");
  }

  const cedibles = temporada.listarCedibles(comprador);
  check(Array.isArray(cedibles) && cedibles.length >= 10,
    "mercado de cedibles: " + cedibles.length + " jugadores");

  const candidato = cedibles.find(
    j => j && j.clubId && JG.clubes[j.clubId] && JG.clubes[j.clubId] !== comprador
  );

  if (!candidato) {
    check(false, "hay un candidato válido para solicitar una cesión");
  } else {
    const propietario = JG.clubes[candidato.clubId];
    const randomAnterior = Math.random;
    let llamadasRandom = 0;
    let resultado;

    try {
      Math.random = () => (++llamadasRandom === 1 ? 0.999 : 0);
      resultado = temporada.pedirCesion(comprador.id, candidato.id);
    } finally {
      Math.random = randomAnterior;
    }

    check(!!resultado && resultado.ok, "cesión entrante aceptada");
    check(
      comprador.plantilla.includes(candidato.id) &&
      !propietario.plantilla.includes(candidato.id) &&
      candidato.clubId === comprador.id &&
      candidato.cedidoA === comprador.id &&
      candidato.cedidoDe === propietario.id,
      "cesión actualiza correctamente ambas plantillas y la ficha"
    );
  }

  const jugadorEntreno = comprador.plantilla
    .map(id => JG.jugadores[id])
    .find(j => j && !(j.lesionDias > 0));

  if (!jugadorEntreno) {
    check(false, "hay un jugador disponible para entrenar");
  } else {
    const asignacion = temporada.asignarEntreno(jugadorEntreno.id, "recuperacion");
    check(
      asignacion.ok && jugadorEntreno.entreno === "recuperacion",
      "foco de entrenamiento asignado"
    );

    jugadorEntreno.energia = 60;
    temporada.entrenamientoDiario(jugadorEntreno, comprador);
    check(
      jugadorEntreno.energia > 60,
      "entreno de recuperación aumenta energía (60 → " +
        jugadorEntreno.energia.toFixed(1) + ")"
    );
  }
}


  // ==========================================================
  // F17. POSICIONES SECUNDARIAS REALES
  // ==========================================================

  console.log("\n=== F17. Posiciones secundarias reales ===");

  temporada.nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });

  const clubBarcelona = JG.clubes[JG.clubUsuario];
  prepararPresupuesto(clubBarcelona);
  JG.dia = 10;

  const sz = Object.values(JG.jugadores).find(
    j => j.nombre && j.nombre.includes("Szczęsny")
  );

  check(
    !!sz && sz.pos === "POR" &&
      !(sz.posicionesAlt || []).length,
    "Szczęsny es portero sin posiciones secundarias absurdas"
  );

  const yamal = Object.values(JG.jugadores).find(
    j => j.nombre === "Lamine Yamal"
  );

  check(
    !!yamal && (yamal.posicionesAlt || []).length > 0,
    "Lamine Yamal tiene posiciones secundarias reales"
  );

  const porterosMal = Object.values(JG.jugadores).filter(
    j => j.pos === "POR" && (j.posicionesAlt || []).length > 0
  );

  check(
    porterosMal.length === 0,
    "ningún portero tiene posiciones secundarias de campo"
  );

  const oviedo = Object.values(JG.clubes).find(
    c => c.nombre === "Real Oviedo"
  );

  const escandell = oviedo && Array.isArray(oviedo.plantilla)
    ? oviedo.plantilla
        .map(id => JG.jugadores[id])
        .find(j => j && j.nombre === "Aarón Escandell")
    : null;

  check(
    !!escandell && escandell.pos === "POR" &&
      oviedo.plantilla.length >= 18,
    "Real Oviedo carga su plantilla real y a Aarón Escandell"
  );

  // ==========================================================
  // F18. FILIAL: CASOS NO CUBIERTOS POR F10
  // ==========================================================

  console.log("\n=== F18. Filial: veterano y renovación ===");

  const filialBarcelona = clubBarcelona.filialId
    ? JG.clubes[clubBarcelona.filialId]
    : null;

  const szBarcelona = Object.values(JG.jugadores).find(
    j => j.nombre && j.nombre.includes("Szczęsny")
  );

  if (szBarcelona) {
    const intentoBajada = temporada.bajarAlFilial(
      clubBarcelona.id,
      szBarcelona.id
    );

    check(
      !intentoBajada.ok,
      "Szczęsny no puede ser enviado al filial"
    );
  } else {
    check(false, "Szczęsny está disponible para probar el bloqueo de bajada");
  }

  if (filialBarcelona && filialBarcelona.plantilla.length > 0) {
    const jugadorRenovacion = JG.jugadores[
      filialBarcelona.plantilla[0]
    ];

    if (!jugadorRenovacion) {
      check(false, "el jugador elegido para renovar existe");
    } else {
      let sueldoRenovacion =
        Math.max(Number(jugadorRenovacion.sueldo) || 0, 0.1) * 1.5;

      let renovacion = temporada.renovarJugador(
        clubBarcelona.id,
        jugadorRenovacion.id,
        2,
        sueldoRenovacion
      );

      // Si el primer sueldo no alcanza el mínimo, usar la exigencia
      // devuelta por la propia función. No se inventa una tarifa.
      if (!renovacion.ok && Number.isFinite(renovacion.pide)) {
        sueldoRenovacion = renovacion.pide * 1.01;
        renovacion = temporada.renovarJugador(
          clubBarcelona.id,
          jugadorRenovacion.id,
          2,
          sueldoRenovacion
        );
      }

      check(
        renovacion.ok ||
          /presupuesto salarial/i.test(renovacion.msg || ""),
        "la renovación del jugador del filial se reconoce como propia"
      );
    }
  } else {
    check(
      false,
      "el Barcelona tiene filial con jugadores para probar renovaciones"
    );
  }

  // ==========================================================
  // F19. NEGOCIACIÓN MULTI-RONDA CON EL CLUB Y EL JUGADOR
  // ==========================================================

  console.log("\n=== F19. Negociación multi-ronda ===");

  const compradorF19 = JG.clubes[JG.clubUsuario];
  prepararPresupuesto(compradorF19);
  JG.dia = 10;

  const candidatosF19 = Object.values(JG.clubes)
    .filter(c =>
      c.comp === "L1" &&
      c.id !== compradorF19.id &&
      Array.isArray(c.plantilla)
    )
    .flatMap(vendedor =>
      vendedor.plantilla
        .map(id => JG.jugadores[id])
        .filter(j =>
          j &&
          j.clubId === vendedor.id &&
          j.cedidoA == null &&
          Number.isFinite(j.mediaBase)
        )
       
        .map(j => ({ jugador: j, vendedor }))
    )
    .filter(({ jugador }) => {
      const valor = temporada.valorReal(jugador);
      return Number.isFinite(valor) &&
        valor > 0 &&
        (!Number.isFinite(jugador.clausula) ||
          jugador.clausula > valor * 3.5);
    })
    .sort((a, b) => a.jugador.mediaBase - b.jugador.mediaBase);

  const objetivoF19 = candidatosF19.length
    ? candidatosF19[0].jugador
    : null;

  if (!objetivoF19) {
    check(false, "existe un jugador de L1 negociable sin activar su cláusula");
  } else {
    const valorInicial = temporada.valorReal(objetivoF19);

    // Primera ronda: una oferta muy baja debe provocar una respuesta
    // negativa o una contraoferta, nunca un fichaje.
    JG.negociaciones = {};

    const ofertaBaja = temporada.ofertaUsuarioAJugador(
      objetivoF19.id,
      valorInicial * 0.1,
      objetivoF19.sueldo * 1.5,
      3
    );

    check(
      !ofertaBaja.ok &&
        (ofertaBaja.contra != null ||
          (ofertaBaja.msg || "").length > 10),
      "una oferta baja provoca rechazo o contraoferta"
    );

    // Segunda ronda: las ofertas muy bajas reducen la estabilidad
    // hasta romper la negociación.
    JG.negociaciones = {};

    let negociacionRota = false;
    let rondasRuptura = 0;

    while (rondasRuptura < 8 && !negociacionRota) {
      rondasRuptura++;

      const respuesta = temporada.ofertaUsuarioAJugador(
        objetivoF19.id,
        valorInicial * 0.1,
        objetivoF19.sueldo * 1.5,
        3
      );

      negociacionRota = respuesta.roto === true;
    }

    check(
      negociacionRota,
      "las rondas de ofertas insuficientes rompen la negociación"
    );

    // Tercera ronda: reiniciar el estado y negociar las dos fases.
    JG.negociaciones = {};

    const vendedorF19 = JG.clubes[objetivoF19.clubId];
    const plantillaVendedorAntes = vendedorF19
      ? vendedorF19.plantilla.includes(objetivoF19.id)
      : false;

    const importeGeneroso = valorInicial * 3.5;

    const acuerdoClub = temporada.ofertaUsuarioAJugador(
      objetivoF19.id,
      importeGeneroso,
      objetivoF19.sueldo * 2,
      4
    );

    const negociacionJugador =
      JG.negociaciones &&
      JG.negociaciones[objetivoF19.id];

    check(
      acuerdoClub.ok === true &&
        acuerdoClub.faseJugador === true &&
        negociacionJugador &&
        negociacionJugador.fase === "jugador",
      "el club vendedor acepta y habilita la fase del jugador"
    );

    if (
      acuerdoClub.ok === true &&
      acuerdoClub.faseJugador === true &&
      negociacionJugador &&
      negociacionJugador.fase === "jugador"
    ) {
      const sueldoExigido = negociacionJugador.sueldoPide;

      check(
        Number.isFinite(sueldoExigido) && sueldoExigido > 0,
        "la negociación registra el sueldo exigido por el jugador"
      );

      const cierre = fichajes.negociarContratoJugador(
        objetivoF19.id,
        sueldoExigido * 1.1,
        4
      );

      check(
        cierre.ok === true,
        "el jugador acepta el contrato y se cierra el fichaje"
      );

      check(
        compradorF19.plantilla.includes(objetivoF19.id),
        "el jugador fichado entra en la plantilla del Barcelona"
      );

      check(
        !!vendedorF19 &&
          !vendedorF19.plantilla.includes(objetivoF19.id) &&
          objetivoF19.clubId === compradorF19.id,
        "el jugador sale del vendedor y queda vinculado al comprador"
      );
    } else {
      check(false, "el jugador registra una exigencia salarial válida");
      check(false, "el jugador acepta el contrato y se cierra el fichaje");
      check(false, "el jugador fichado entra en la plantilla del Barcelona");
      check(
        false,
        "el jugador sale del vendedor y queda vinculado al comprador"
      );
    }
  }


  console.log(
    fallos === 0
      ? "\nOK: F7-F12 y F17-F19 modulares superados"
      : "\nERROR: " + fallos + " prueba(s) fallida(s)"
  );

  process.exitCode = fallos === 0 ? 0 : 1;
}

main().catch(error => {
  console.error("ERROR:", error.stack || error.message);
  process.exitCode = 1;
});

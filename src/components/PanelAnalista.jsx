
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { supabase } from "../supabaseClient";

const PRIORIDADES = {
  critica: { label: "Crítica", orden: 1 },
  alta: { label: "Alta", orden: 2 },
  media: { label: "Media", orden: 3 },
  baja: { label: "Baja", orden: 4 },
};

const ESTADOS = {
  nuevo: "Nuevo",
  en_analisis: "En análisis",
  cerrado: "Cerrado",
};

const TIPOS = {
  phishing: "Phishing",
  ransomware: "Ransomware",
  acceso_no_autorizado: "Acceso no autorizado",
  filtracion: "Filtración de información",
  caida_servicio: "Caída de servicio",
  otro: "Otro",
};

function fechaFormato(fecha) {
  if (!fecha) return "Sin fecha";

  return new Date(fecha).toLocaleString("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function cantidadOrganismos(valor) {
  if (Array.isArray(valor)) return valor.length;
  if (typeof valor === "number") return valor;

  if (typeof valor === "string" && valor.trim()) {
    const numero = Number(valor);
    return Number.isNaN(numero) ? valor : numero;
  }

  return 0;
}

function normalizar(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function ContadorAnimado({ valor, activo }) {
  const [numero, setNumero] = useState(0);

  useEffect(() => {
    if (!activo) return undefined;

    const destino = Number(valor) || 0;

    if (destino === 0) {
      setNumero(0);
      return undefined;
    }

    let inicio = null;
    let frame;
    const duracion = 850;

    function animar(timestamp) {
      if (inicio === null) inicio = timestamp;

      const progreso = Math.min(
        (timestamp - inicio) / duracion,
        1
      );

      const suavizado = 1 - Math.pow(1 - progreso, 3);

      setNumero(Math.round(destino * suavizado));

      if (progreso < 1) {
        frame = requestAnimationFrame(animar);
      }
    }

    frame = requestAnimationFrame(animar);

    return () => cancelAnimationFrame(frame);
  }, [valor, activo]);

  return <>{numero}</>;
}

function PanelSkeleton() {
  return (
    <div
      className="analista-skeleton-grid"
      aria-label="Cargando información"
    >
      {[1, 2, 3].map((item) => (
        <div className="analista-skeleton-card" key={item}>
          <span className="analista-skeleton-line analista-skeleton-short" />
          <span className="analista-skeleton-line analista-skeleton-number" />
          <span className="analista-skeleton-line" />
        </div>
      ))}
    </div>
  );
}

export default function PanelAnalista() {
  const [reportes, setReportes] = useState([]);
  const [campanas, setCampanas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(null);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [toast, setToast] = useState("");

  // Filtros
  const [busqueda, setBusqueda] = useState("");
  const [filtroPrioridad, setFiltroPrioridad] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroIndicador, setFiltroIndicador] = useState("");

  // Orden inicial: prioridad y luego fecha.
  const [orden, setOrden] = useState({
    columna: "prioridad",
    direccion: "asc",
  });

  // Drawer
  const [reporteSeleccionado, setReporteSeleccionado] =
    useState(null);

  const [contadoresVisibles, setContadoresVisibles] =
    useState(false);

  const drawerRef = useRef(null);
  const botonCerrarRef = useRef(null);
  const elementoAnteriorRef = useRef(null);
  const toastTimerRef = useRef(null);
  const mensajeTimerRef = useRef(null);

  // =====================================
  // CARGA DE DATOS
  // =====================================

  const cargarDatos = useCallback(async () => {
    try {
      setError("");

      const [respuestaReportes, respuestaCampanas] =
        await Promise.all([
          supabase
            .from("reportes")
            .select(
              "id, user_id, organismo, tipo, sistema_afectado, descripcion, datos_personales, servicio_caido, indicador, prioridad, estado, created_at"
            )
            .order("created_at", { ascending: false }),

          supabase
            .from("campanas")
            .select("indicador, reportes, organismos, ultimo"),
        ]);

      if (respuestaReportes.error) {
        throw respuestaReportes.error;
      }

      if (respuestaCampanas.error) {
        throw respuestaCampanas.error;
      }

      const ordenados = [...(respuestaReportes.data || [])].sort(
        (a, b) => {
          const prioridadA =
            PRIORIDADES[a.prioridad]?.orden ?? 99;

          const prioridadB =
            PRIORIDADES[b.prioridad]?.orden ?? 99;

          if (prioridadA !== prioridadB) {
            return prioridadA - prioridadB;
          }

          return (
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()
          );
        }
      );

      setReportes(ordenados);
      setCampanas(respuestaCampanas.data || []);
      setContadoresVisibles(true);
    } catch (err) {
      console.error("Error cargando panel:", err);

      setError(
        "No se pudieron cargar los datos: " + err.message
      );
    } finally {
      setCargando(false);
    }
  }, []);

  // =====================================
  // TIEMPO REAL
  // =====================================

  useEffect(() => {
    cargarDatos();

    const canal = supabase
      .channel("centinela-reportes-tiempo-real")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "reportes",
        },
        (payload) => {
          cargarDatos();

          const nuevoReporte = payload.new || {};

          const organismo =
            nuevoReporte.organismo || "Organismo sin identificar";

          const tipo =
            TIPOS[nuevoReporte.tipo] ||
            nuevoReporte.tipo ||
            "Tipo no especificado";

          setToast(
            `Nuevo reporte de ${organismo}: ${tipo}`
          );

          if (toastTimerRef.current) {
            clearTimeout(toastTimerRef.current);
          }

          toastTimerRef.current = setTimeout(() => {
            setToast("");
          }, 5000);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "reportes",
        },
        () => {
          cargarDatos();
        }
      )
      .subscribe((estado) => {
        if (estado === "CHANNEL_ERROR") {
          setError(
            "No se pudo establecer la conexión en tiempo real."
          );
        }
      });

    return () => {
      supabase.removeChannel(canal);

      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }

      if (mensajeTimerRef.current) {
        clearTimeout(mensajeTimerRef.current);
      }
    };
  }, [cargarDatos]);

  // =====================================
  // CAMBIAR ESTADO
  // =====================================

  async function cambiarEstado(id, nuevoEstado) {
    setError("");
    setMensaje("");
    setActualizando(id);

    try {
      const { error } = await supabase
        .from("reportes")
        .update({ estado: nuevoEstado })
        .eq("id", id);

      if (error) throw error;

      setMensaje("Estado del incidente actualizado");

      if (mensajeTimerRef.current) {
        clearTimeout(mensajeTimerRef.current);
      }

      mensajeTimerRef.current = setTimeout(() => {
        setMensaje("");
      }, 4000);

      await cargarDatos();

      setReporteSeleccionado((actual) =>
        actual?.id === id
          ? { ...actual, estado: nuevoEstado }
          : actual
      );
    } catch (err) {
      console.error("Error actualizando estado:", err);

      setError(
        "No se pudo actualizar el estado: " + err.message
      );
    } finally {
      setActualizando(null);
    }
  }

  // =====================================
  // CONTADORES
  // =====================================

  const totalCriticos = reportes.filter(
    (r) => r.prioridad === "critica"
  ).length;

  const totalAbiertos = reportes.filter(
    (r) => r.estado !== "cerrado"
  ).length;

  // =====================================
  // FILTROS
  // =====================================

  const reportesFiltrados = useMemo(() => {
    const termino = normalizar(busqueda);

    return reportes.filter((reporte) => {
      const coincideTexto =
        !termino ||
        [
          reporte.organismo,
          reporte.descripcion,
          reporte.indicador,
        ].some((valor) =>
          normalizar(valor).includes(termino)
        );

      const coincidePrioridad =
        !filtroPrioridad ||
        reporte.prioridad === filtroPrioridad;

      const coincideEstado =
        !filtroEstado ||
        reporte.estado === filtroEstado;

      const coincideTipo =
        !filtroTipo ||
        reporte.tipo === filtroTipo;

      const coincideIndicador =
        !filtroIndicador ||
        normalizar(reporte.indicador) ===
          normalizar(filtroIndicador);

      return (
        coincideTexto &&
        coincidePrioridad &&
        coincideEstado &&
        coincideTipo &&
        coincideIndicador
      );
    });
  }, [
    reportes,
    busqueda,
    filtroPrioridad,
    filtroEstado,
    filtroTipo,
    filtroIndicador,
  ]);

  // =====================================
  // ORDENAMIENTO
  // =====================================

  const reportesOrdenados = useMemo(() => {
    const copia = [...reportesFiltrados];

    copia.sort((a, b) => {
      let comparacion = 0;

      if (orden.columna === "prioridad") {
        comparacion =
          (PRIORIDADES[a.prioridad]?.orden ?? 99) -
          (PRIORIDADES[b.prioridad]?.orden ?? 99);
      } else if (orden.columna === "fecha") {
        comparacion =
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime();
      } else {
        comparacion = String(
          a[orden.columna] ?? ""
        ).localeCompare(
          String(b[orden.columna] ?? ""),
          "es",
          { sensitivity: "base" }
        );
      }

      return orden.direccion === "asc"
        ? comparacion
        : -comparacion;
    });

    return copia;
  }, [reportesFiltrados, orden]);

  function ordenarPor(columna) {
    setOrden((actual) => ({
      columna,
      direccion:
        actual.columna === columna &&
        actual.direccion === "asc"
          ? "desc"
          : "asc",
    }));
  }

  function indicadorOrden(columna) {
    if (orden.columna !== columna) return "↕";

    return orden.direccion === "asc" ? "↑" : "↓";
  }

  function limpiarFiltros() {
    setBusqueda("");
    setFiltroPrioridad("");
    setFiltroEstado("");
    setFiltroTipo("");
    setFiltroIndicador("");
  }

  // =====================================
  // FILTRO DE CAMPAÑAS
  // =====================================

  function toggleCampana(indicador) {
    setFiltroIndicador((actual) =>
      normalizar(actual) === normalizar(indicador)
        ? ""
        : indicador
    );
  }

  // =====================================
  // DATOS DE LOS GRÁFICOS
  // =====================================

  const conteoTipos = useMemo(() => {
    return Object.entries(TIPOS).map(
      ([valor, etiqueta]) => ({
        valor,
        etiqueta,
        cantidad: reportes.filter(
          (r) => r.tipo === valor
        ).length,
      })
    );
  }, [reportes]);

  const conteoPrioridades = useMemo(() => {
    return Object.entries(PRIORIDADES).map(
      ([valor, datos]) => ({
        valor,
        etiqueta: datos.label,
        cantidad: reportes.filter(
          (r) => r.prioridad === valor
        ).length,
      })
    );
  }, [reportes]);

  const maxTipos = Math.max(
    1,
    ...conteoTipos.map((item) => item.cantidad)
  );

  const maxPrioridades = Math.max(
    1,
    ...conteoPrioridades.map((item) => item.cantidad)
  );

  const evolucionIncidentes = useMemo(() => {
    const hoy = new Date();
    const dias = [];

    for (let i = 13; i >= 0; i--) {
      const fecha = new Date(hoy);
      fecha.setDate(hoy.getDate() - i);
      fecha.setHours(0, 0, 0, 0);

      const clave = [
        fecha.getFullYear(),
        String(fecha.getMonth() + 1).padStart(2, "0"),
        String(fecha.getDate()).padStart(2, "0"),
      ].join("-");

      dias.push({
        clave,
        etiqueta: fecha.toLocaleDateString("es-AR", {
          day: "2-digit",
          month: "2-digit",
        }),
        cantidad: 0,
      });
    }

    const conteos = new Map(
      dias.map((dia) => [dia.clave, dia])
    );

    reportes.forEach((reporte) => {
      if (!reporte.created_at) return;

      const fecha = new Date(reporte.created_at);
      if (Number.isNaN(fecha.getTime())) return;

      const clave = [
        fecha.getFullYear(),
        String(fecha.getMonth() + 1).padStart(2, "0"),
        String(fecha.getDate()).padStart(2, "0"),
      ].join("-");

      const dia = conteos.get(clave);
      if (dia) dia.cantidad += 1;
    });

    return dias;
  }, [reportes]);

  const maxEvolucion = Math.max(
    1,
    ...evolucionIncidentes.map((dia) => dia.cantidad)
  );

  // =====================================
  // EXPORTAR CSV
  // =====================================

  function exportarCSV() {
    const columnas = [
      "Fecha",
      "Organismo",
      "Tipo",
      "Descripción",
      "Indicador",
      "Prioridad",
      "Estado",
    ];

    function escaparCSV(valor) {
      const texto = String(valor ?? "");
      return `"${texto.replace(/"/g, '""')}"`;
    }

    const filas = reportesOrdenados.map((reporte) => [
      fechaFormato(reporte.created_at),
      reporte.organismo || "Sin organismo",
      TIPOS[reporte.tipo] || reporte.tipo,
      reporte.descripcion,
      reporte.indicador || "Sin indicador",
      PRIORIDADES[reporte.prioridad]?.label ||
        reporte.prioridad ||
        "Sin prioridad",
      ESTADOS[reporte.estado] ||
        reporte.estado ||
        "Nuevo",
    ]);

    const contenido = [
      columnas.map(escaparCSV).join(","),
      ...filas.map((fila) =>
        fila.map(escaparCSV).join(",")
      ),
    ].join("\r\n");

    const blob = new Blob(
      ["\uFEFF" + contenido],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");

    enlace.href = url;
    enlace.download = "centinela-incidentes.csv";

    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();

    URL.revokeObjectURL(url);
  }

  // =====================================
  // DRAWER
  // =====================================

  function abrirDrawer(reporte) {
    elementoAnteriorRef.current = document.activeElement;
    setReporteSeleccionado(reporte);
  }

  const cerrarDrawer = useCallback(() => {
    setReporteSeleccionado(null);
  }, []);

  useEffect(() => {
    if (!reporteSeleccionado) return undefined;

    botonCerrarRef.current?.focus();

    function manejarTeclado(evento) {
      if (evento.key === "Escape") {
        evento.preventDefault();
        cerrarDrawer();
      }

      if (evento.key === "Tab" && drawerRef.current) {
        const elementos = drawerRef.current.querySelectorAll(
          'button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex="0"]'
        );

        if (!elementos.length) return;

        const primero = elementos[0];
        const ultimo = elementos[elementos.length - 1];

        if (
          evento.shiftKey &&
          document.activeElement === primero
        ) {
          evento.preventDefault();
          ultimo.focus();
        } else if (
          !evento.shiftKey &&
          document.activeElement === ultimo
        ) {
          evento.preventDefault();
          primero.focus();
        }
      }
    }

    document.addEventListener("keydown", manejarTeclado);

    return () => {
      document.removeEventListener("keydown", manejarTeclado);
      elementoAnteriorRef.current?.focus?.();
    };
  }, [reporteSeleccionado, cerrarDrawer]);

  // =====================================
  // RENDER
  // =====================================

  return (
    <main className="container analista-panel">

      {/* ENCABEZADO */}

      <section className="card analista-encabezado">
        <div>
          <span className="analista-overline">
            CENTRO DE OPERACIONES
          </span>

          <h2>Monitoreo de ciberincidentes</h2>

          <p>
            Monitoreo, análisis y gestión de ciberincidentes
            reportados por los organismos.
          </p>
        </div>

        <button
          className="btn analista-refresh"
          onClick={cargarDatos}
          disabled={cargando}
        >
          {cargando ? "Actualizando..." : "↻ Actualizar"}
        </button>
      </section>

      {/* ERRORES Y MENSAJES */}

      {error && (
        <div className="alerta error" role="alert">
          <strong>Error:</strong> {error}
        </div>
      )}

      {mensaje && (
        <div
          className="alerta exito analista-mensaje"
          role="status"
        >
          {mensaje}
        </div>
      )}

      {toast && (
        <div
          className="analista-toast"
          role="status"
          aria-live="polite"
        >
          <span className="analista-toast-icon">!</span>

          <span>{toast}</span>

          <button
            type="button"
            onClick={() => setToast("")}
            aria-label="Cerrar notificación"
          >
            ×
          </button>
        </div>
      )}

      {/* CONTADORES */}

      {cargando ? (
        <PanelSkeleton />
      ) : (
        <section
          className="analista-kpis"
          aria-label="Resumen de incidentes"
        >
          <article className="analista-kpi">
            <span className="analista-kpi-label">
              Total de incidentes
            </span>

            <strong className="analista-kpi-value">
              <ContadorAnimado
                valor={reportes.length}
                activo={contadoresVisibles}
              />
            </strong>

            <span className="analista-kpi-detail">
              Reportes registrados
            </span>
          </article>

          <article className="analista-kpi analista-kpi-critical">
            <span className="analista-kpi-label">
              Incidentes críticos
            </span>

            <strong className="analista-kpi-value">
              <ContadorAnimado
                valor={totalCriticos}
                activo={contadoresVisibles}
              />
            </strong>

            <span className="analista-kpi-detail">
              Prioridad crítica
            </span>
          </article>

          <article className="analista-kpi">
            <span className="analista-kpi-label">
              Incidentes abiertos
            </span>

            <strong className="analista-kpi-value">
              <ContadorAnimado
                valor={totalAbiertos}
                activo={contadoresVisibles}
              />
            </strong>

            <span className="analista-kpi-detail">
              Pendientes de cierre
            </span>
          </article>
        </section>
      )}

      {/* GRÁFICOS */}

      <section className="analista-graficos">
        <article className="card analista-chart-card">
          <div className="analista-section-heading">
            <div>
              <h3>Incidentes por tipo</h3>
              <p>Distribución de los reportes cargados</p>
            </div>

            <span className="analista-chart-icon">▥</span>
          </div>

          {cargando ? (
            <div className="analista-chart-skeleton" />
          ) : (
            <div className="analista-chart-list">
              {conteoTipos.map((item) => (
                <div
                  className="analista-chart-row"
                  key={item.valor}
                >
                  <div className="analista-chart-label">
                    <span>{item.etiqueta}</span>
                    <strong>{item.cantidad}</strong>
                  </div>

                  <div className="analista-bar-track">
                    <div
                      className="analista-bar analista-bar-type"
                      style={{
                        width: `${
                          (item.cantidad / maxTipos) * 100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="card analista-chart-card">
          <div className="analista-section-heading">
            <div>
              <h3>Incidentes por prioridad</h3>
              <p>Distribución según nivel de prioridad</p>
            </div>

            <span className="analista-chart-icon">▤</span>
          </div>

          {cargando ? (
            <div className="analista-chart-skeleton" />
          ) : (
            <div className="analista-chart-list">
              {conteoPrioridades.map((item) => (
                <div
                  className="analista-chart-row"
                  key={item.valor}
                >
                  <div className="analista-chart-label">
                    <span>{item.etiqueta}</span>
                    <strong>{item.cantidad}</strong>
                  </div>

                  <div className="analista-bar-track">
                    <div
                      className={`analista-bar analista-bar-${item.valor}`}
                      style={{
                        width: `${
                          (item.cantidad / maxPrioridades) * 100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="card analista-chart-card analista-chart-evolucion">
          <div className="analista-section-heading">
            <div>
              <h3>Evolución de incidentes</h3>
              <p>Reportes registrados durante los últimos 14 días</p>
            </div>

            <span className="analista-chart-icon">↗</span>
          </div>

          {cargando ? (
            <div className="analista-chart-skeleton" />
          ) : (
            <div
              className="analista-evolucion"
              role="img"
              aria-label="Cantidad diaria de incidentes durante los últimos 14 días"
            >
              {evolucionIncidentes.map((dia) => (
                <div
                  className="analista-evolucion-dia"
                  key={dia.clave}
                  title={`${dia.etiqueta}: ${dia.cantidad} incidentes`}
                >
                  <strong>{dia.cantidad}</strong>

                  <div className="analista-evolucion-track">
                    <div
                      className="analista-evolucion-bar"
                      style={{
                        height: `${(dia.cantidad / maxEvolucion) * 100}%`,
                      }}
                    />
                  </div>

                  <span>{dia.etiqueta}</span>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* CAMPAÑAS */}

      <section className="card analista-seccion">
        <div className="analista-section-heading">
          <div>
            <h2>Alertas de campañas detectadas</h2>

            <p>
              Indicadores reportados por múltiples organismos.
              Seleccioná una campaña para filtrar los incidentes.
            </p>
          </div>

          {filtroIndicador && (
            <button
              className="btn btn-ghost analista-clear-campaign"
              onClick={() => setFiltroIndicador("")}
            >
              Quitar filtro de campaña
            </button>
          )}
        </div>

        {cargando ? (
          <PanelSkeleton />
        ) : campanas.length === 0 ? (
          <div className="analista-empty">
            No se detectaron campañas compartidas entre organismos.
          </div>
        ) : (
          <div className="campanas-grid analista-campanas-grid">
            {campanas.map((campana, index) => {
              const activa =
                normalizar(filtroIndicador) ===
                normalizar(campana.indicador);

              return (
                <button
                  type="button"
                  className={`campana analista-campana ${
                    activa ? "analista-campana-activa" : ""
                  }`}
                  key={`${campana.indicador}-${index}`}
                  onClick={() =>
                    toggleCampana(campana.indicador)
                  }
                  aria-pressed={activa}
                >
                  <span className="badge critica">
                    Campaña detectada
                  </span>

                  <strong className="analista-campana-indicador">
                    {campana.indicador}
                  </strong>

                  <span className="analista-campana-metricas">
                    <span>
                      <strong>{campana.reportes}</strong>{" "}
                      reportes relacionados
                    </span>

                    <span>
                      <strong>
                        {cantidadOrganismos(campana.organismos)}
                      </strong>{" "}
                      organismos involucrados
                    </span>
                  </span>

                  <small>
                    Último reporte: {fechaFormato(campana.ultimo)}
                  </small>

                  <span className="analista-campana-hint">
                    {activa
                      ? "Filtro activo · Clic para quitar"
                      : "Clic para filtrar"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* TABLA Y FILTROS */}

      <section
        className="card analista-seccion"
        id="gestion-incidentes"
      >
        <div className="analista-section-heading analista-table-heading">
          <div>
            <h2>Gestión de incidentes</h2>

            <p>
              Consultá, filtrá, ordená y gestioná los reportes recibidos.
            </p>
          </div>

          <button
            className="btn analista-export"
            onClick={exportarCSV}
            disabled={
              cargando || reportesOrdenados.length === 0
            }
          >
            ↓ Exportar CSV
          </button>
        </div>

        {/* FILTROS */}

        <div className="analista-filtros">
          <div className="analista-search-wrap">
            <label htmlFor="analista-busqueda">
              Buscar
            </label>

            <input
              id="analista-busqueda"
              className="campo"
              type="search"
              placeholder="Organismo, descripción o indicador..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="analista-prioridad">
              Prioridad
            </label>

            <select
              id="analista-prioridad"
              className="campo"
              value={filtroPrioridad}
              onChange={(e) =>
                setFiltroPrioridad(e.target.value)
              }
            >
              <option value="">Todas</option>

              {Object.entries(PRIORIDADES).map(
                ([valor, datos]) => (
                  <option key={valor} value={valor}>
                    {datos.label}
                  </option>
                )
              )}
            </select>
          </div>

          <div>
            <label htmlFor="analista-estado">
              Estado
            </label>

            <select
              id="analista-estado"
              className="campo"
              value={filtroEstado}
              onChange={(e) =>
                setFiltroEstado(e.target.value)
              }
            >
              <option value="">Todos</option>

              {Object.entries(ESTADOS).map(
                ([valor, etiqueta]) => (
                  <option key={valor} value={valor}>
                    {etiqueta}
                  </option>
                )
              )}
            </select>
          </div>

          <div>
            <label htmlFor="analista-tipo">
              Tipo
            </label>

            <select
              id="analista-tipo"
              className="campo"
              value={filtroTipo}
              onChange={(e) =>
                setFiltroTipo(e.target.value)
              }
            >
              <option value="">Todos</option>

              {Object.entries(TIPOS).map(
                ([valor, etiqueta]) => (
                  <option key={valor} value={valor}>
                    {etiqueta}
                  </option>
                )
              )}
            </select>
          </div>

          <button
            type="button"
            className="btn btn-ghost analista-clear-filters"
            onClick={limpiarFiltros}
          >
            Limpiar filtros
          </button>
        </div>

        {/* RESULTADOS */}

        <div className="analista-resultados">
          <span>
            Mostrando{" "}
            <strong>{reportesOrdenados.length}</strong> de{" "}
            <strong>{reportes.length}</strong> incidentes
          </span>

          {filtroIndicador && (
            <span className="analista-active-filter">
              Indicador: {filtroIndicador}

              <button
                type="button"
                onClick={() => setFiltroIndicador("")}
                aria-label="Quitar filtro de indicador"
              >
                ×
              </button>
            </span>
          )}
        </div>

        {/* TABLA */}

        {cargando ? (
          <div className="analista-table-skeleton">
            {[1, 2, 3, 4].map((item) => (
              <div
                className="analista-table-skeleton-row"
                key={item}
              />
            ))}
          </div>
        ) : reportesOrdenados.length === 0 ? (
          <div className="analista-empty analista-empty-filtered">
            <span className="analista-empty-icon">⌕</span>

            <h3>No se encontraron incidentes</h3>

            <p>
              No hay reportes que coincidan con los filtros seleccionados.
            </p>

            <button
              type="button"
              className="btn btn-ghost"
              onClick={limpiarFiltros}
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="tabla-wrap analista-tabla-wrap">
            <table className="tabla analista-tabla">
              <thead>
                <tr>
                  {[
                    ["fecha", "Fecha"],
                    ["organismo", "Organismo"],
                    ["tipo", "Tipo"],
                    ["descripcion", "Descripción"],
                    ["indicador", "Indicador"],
                    ["prioridad", "Prioridad"],
                    ["estado", "Estado"],
                  ].map(([columna, titulo]) => (
                    <th key={columna}>
                      <button
                        type="button"
                        className="analista-sort-button"
                        onClick={() => ordenarPor(columna)}
                        aria-label={`Ordenar por ${titulo}`}
                      >
                        {titulo}

                        <span aria-hidden="true">
                          {indicadorOrden(columna)}
                        </span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {reportesOrdenados.map((reporte) => (
                  <tr
                    key={reporte.id}
                    className="analista-fila"
                    onClick={() => abrirDrawer(reporte)}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" ||
                        e.key === " "
                      ) {
                        e.preventDefault();
                        abrirDrawer(reporte);
                      }
                    }}
                    tabIndex={0}
                    aria-label={`Abrir detalle del incidente de ${
                      reporte.organismo || "organismo sin identificar"
                    }`}
                  >
                    <td className="celda-fecha">
                      {fechaFormato(reporte.created_at)}
                    </td>

                    <td>
                      {reporte.organismo || "Sin organismo"}
                    </td>

                    <td>
                      {TIPOS[reporte.tipo] || reporte.tipo}
                    </td>

                    <td className="celda-descripcion">
                      {reporte.descripcion}
                    </td>

                    <td className="celda-indicador">
                      {reporte.indicador || "Sin indicador"}
                    </td>

                    <td>
                      <span
                        className={`badge ${
                          reporte.prioridad || "baja"
                        }`}
                      >
                        {PRIORIDADES[reporte.prioridad]?.label ||
                          reporte.prioridad ||
                          "Sin prioridad"}
                      </span>
                    </td>

                    <td className="celda-estado">
                      <span
                        className={`analista-estado-tag estado-${
                          reporte.estado || "nuevo"
                        }`}
                      >
                        {ESTADOS[reporte.estado] || "Nuevo"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* DRAWER DE DETALLE */}

      {reporteSeleccionado && (
        <div
          className="analista-drawer-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              cerrarDrawer();
            }
          }}
        >
          <aside
            className="analista-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="analista-drawer-title"
            ref={drawerRef}
          >
            <div className="analista-drawer-header">
              <div>
                <span className="analista-overline">
                  DETALLE DEL REPORTE
                </span>

                <h2 id="analista-drawer-title">
                  Incidente
                </h2>
              </div>

              <button
                type="button"
                className="analista-drawer-close"
                onClick={cerrarDrawer}
                ref={botonCerrarRef}
                aria-label="Cerrar detalle"
              >
                ×
              </button>
            </div>

            <div className="analista-drawer-body">
              <div className="analista-drawer-badges">
                <span
                  className={`badge ${
                    reporteSeleccionado.prioridad || "baja"
                  }`}
                >
                  {PRIORIDADES[
                    reporteSeleccionado.prioridad
                  ]?.label ||
                    reporteSeleccionado.prioridad ||
                    "Sin prioridad"}
                </span>

                <span
                  className={`analista-estado-tag estado-${
                    reporteSeleccionado.estado || "nuevo"
                  }`}
                >
                  {ESTADOS[reporteSeleccionado.estado] || "Nuevo"}
                </span>
              </div>

              <div className="analista-detail-item">
                <span>Organismo</span>

                <strong>
                  {reporteSeleccionado.organismo || "Sin organismo"}
                </strong>
              </div>

              <div className="analista-detail-item">
                <span>Fecha de recepción</span>

                <strong>
                  {fechaFormato(reporteSeleccionado.created_at)}
                </strong>
              </div>

              <div className="analista-detail-item">
                <span>Tipo de incidente</span>

                <strong>
                  {TIPOS[reporteSeleccionado.tipo] ||
                    reporteSeleccionado.tipo}
                </strong>
              </div>

              <div className="analista-detail-item">
                <span>Sistema afectado</span>

                <strong>
                  {reporteSeleccionado.sistema_afectado ||
                    "No especificado"}
                </strong>
              </div>

              <div className="analista-detail-item">
                <span>¿Involucra datos personales?</span>

                <strong>
                  {reporteSeleccionado.datos_personales
                    ? "Sí"
                    : "No"}
                </strong>
              </div>

              <div className="analista-detail-item">
                <span>¿El servicio está caído?</span>

                <strong>
                  {reporteSeleccionado.servicio_caido
                    ? "Sí"
                    : "No"}
                </strong>
              </div>

              <div className="analista-detail-item analista-detail-full">
                <span>Descripción completa</span>

                <p>
                  {reporteSeleccionado.descripcion ||
                    "Sin descripción"}
                </p>
              </div>

              <div className="analista-detail-item analista-detail-full">
                <span>Indicador</span>

                <strong className="analista-detail-indicator">
                  {reporteSeleccionado.indicador ||
                    "Sin indicador"}
                </strong>
              </div>

              <div className="analista-drawer-status">
                <label htmlFor="analista-drawer-estado">
                  Actualizar estado del incidente
                </label>

                <select
                  id="analista-drawer-estado"
                  className="campo"
                  value={reporteSeleccionado.estado || "nuevo"}
                  disabled={
                    actualizando === reporteSeleccionado.id
                  }
                  onChange={(e) =>
                    cambiarEstado(
                      reporteSeleccionado.id,
                      e.target.value
                    )
                  }
                >
                  {Object.entries(ESTADOS).map(
                    ([valor, etiqueta]) => (
                      <option key={valor} value={valor}>
                        {etiqueta}
                      </option>
                    )
                  )}
                </select>

                {actualizando === reporteSeleccionado.id && (
                  <small>Guardando cambios...</small>
                )}
              </div>
            </div>

            <div className="analista-drawer-footer">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={cerrarDrawer}
              >
                Cerrar detalle
              </button>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}

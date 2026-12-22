
import { useCallback, useEffect, useState } from "react";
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

export default function PanelAnalista() {
  const [reportes, setReportes] = useState([]);
  const [campanas, setCampanas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(null);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  // Cargar reportes y campañas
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
    } catch (err) {
      console.error("Error cargando panel:", err);
      setError(
        "No se pudieron cargar los datos: " + err.message
      );
    } finally {
      setCargando(false);
    }
  }, []);

  // Carga inicial y suscripción a tiempo real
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
        () => {
          cargarDatos();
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
    };
  }, [cargarDatos]);

  // Actualizar estado de un incidente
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

      setMensaje("Estado del incidente actualizado correctamente.");

      await cargarDatos();
    } catch (err) {
      console.error("Error actualizando estado:", err);
      setError(
        "No se pudo actualizar el estado: " + err.message
      );
    } finally {
      setActualizando(null);
    }
  }

  const totalCriticos = reportes.filter(
    (r) => r.prioridad === "critica"
  ).length;

  const totalAbiertos = reportes.filter(
    (r) => r.estado !== "cerrado"
  ).length;

  return (
    <main className="container">
      {/* ENCABEZADO Y KPIs */}
      <section className="card">
        <div className="section-header">
          <div>
            <h2>Centro de operaciones</h2>
            <p className="muted">
              Monitoreo, análisis y gestión de ciberincidentes
              reportados por los organismos.
            </p>
          </div>
        </div>

        <div className="kpis">
          <article className="kpi">
            <span className="kpi-label">Total de incidentes</span>
            <strong className="kpi-value">{reportes.length}</strong>
            <span className="kpi-detail">Reportes registrados</span>
          </article>

          <article className="kpi">
            <span className="kpi-label">Incidentes críticos</span>
            <strong className="kpi-value critica-text">
              {totalCriticos}
            </strong>
            <span className="kpi-detail">Prioridad crítica</span>
          </article>

          <article className="kpi">
            <span className="kpi-label">Incidentes abiertos</span>
            <strong className="kpi-value">{totalAbiertos}</strong>
            <span className="kpi-detail">Pendientes de resolución</span>
          </article>
        </div>
      </section>

      {/* ERRORES Y CONFIRMACIONES */}
      {error && (
        <div className="alerta error" role="alert">
          <strong>Error:</strong> {error}
        </div>
      )}

      {mensaje && (
        <div className="alerta exito" role="status">
          {mensaje}
        </div>
      )}

      {/* ALERTAS DE CAMPAÑAS */}
      <section className="card">
        <div className="section-header">
          <div>
            <h2 className="card-title">
              Alertas de campañas detectadas
            </h2>
            <p className="muted">
              Indicadores reportados por múltiples organismos.
            </p>
          </div>

          <span className="badge critica">
            {campanas.length} detectadas
          </span>
        </div>

        {cargando ? (
          <p className="muted">Cargando campañas...</p>
        ) : campanas.length === 0 ? (
          <p className="empty-state">
            No se detectaron campañas compartidas entre organismos.
          </p>
        ) : (
          <div className="campanas-grid">
            {campanas.map((campana, index) => (
              <article
                className="campana"
                key={`${campana.indicador}-${index}`}
              >
                <span className="badge critica">
                  Campaña detectada
                </span>

                <h3 className="campana-indicador">
                  {campana.indicador}
                </h3>

                <div className="campana-metricas">
                  <p>
                    <strong>{campana.reportes}</strong>
                    <span> reportes relacionados</span>
                  </p>

                  <p>
                    <strong>
                      {cantidadOrganismos(campana.organismos)}
                    </strong>
                    <span> organismos involucrados</span>
                  </p>
                </div>

                <small className="muted">
                  Último reporte: {fechaFormato(campana.ultimo)}
                </small>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* TABLA DE INCIDENTES */}
      <section className="card">
        <div className="section-header">
          <div>
            <h2 className="card-title">Gestión de incidentes</h2>
            <p className="muted">
              Todos los reportes recibidos, ordenados por prioridad.
            </p>
          </div>

          <button
            className="btn btn-ghost"
            onClick={cargarDatos}
            disabled={cargando}
          >
            {cargando ? "Actualizando..." : "Actualizar"}
          </button>
        </div>

        {cargando ? (
          <p className="muted">Cargando incidentes...</p>
        ) : reportes.length === 0 ? (
          <p className="empty-state">
            Todavía no hay incidentes registrados.
          </p>
        ) : (
          <div className="tabla-wrap">
            <table className="tabla">
              <thead>
                <tr>
                  {[
                    "Fecha",
                    "Organismo",
                    "Tipo",
                    "Descripción",
                    "Indicador",
                    "Prioridad",
                    "Estado",
                  ].map((titulo) => (
                    <th key={titulo}>
                      {titulo}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {reportes.map((reporte) => (
                  <tr key={reporte.id}>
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
                      <select
                        className="campo"
                        value={reporte.estado || "nuevo"}
                        disabled={actualizando === reporte.id}
                        onChange={(e) =>
                          cambiarEstado(
                            reporte.id,
                            e.target.value
                          )
                        }
                        aria-label={`Estado del reporte ${reporte.id}`}
                      >
                        {Object.entries(ESTADOS).map(
                          ([valor, etiqueta]) => (
                            <option key={valor} value={valor}>
                              {etiqueta}
                            </option>
                          )
                        )}
                      </select>

                      {actualizando === reporte.id && (
                        <small className="muted">
                          Guardando...
                        </small>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

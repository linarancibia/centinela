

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
      <section className="card">
        <h2>Centro de operaciones</h2>
        <p>
          Monitoreo, análisis y gestión de ciberincidentes
          reportados por los organismos.
        </p>

        <div
          style={{
            display: "flex",
            gap: "12px",
            flexWrap: "wrap",
            marginTop: "20px",
          }}
        >
          <div className="card">
            <strong>Total de incidentes</strong>
            <h2>{reportes.length}</h2>
          </div>

          <div className="card">
            <strong>Incidentes críticos</strong>
            <h2>{totalCriticos}</h2>
          </div>

          <div className="card">
            <strong>Incidentes abiertos</strong>
            <h2>{totalAbiertos}</h2>
          </div>
        </div>
      </section>

      {/* ERRORES Y CONFIRMACIONES */}
      {error && (
        <div className="alerta" role="alert">
          <strong>Error:</strong> {error}
        </div>
      )}

      {mensaje && (
        <div className="alerta" role="status">
          {mensaje}
        </div>
      )}

      {/* ALERTAS DE CAMPAÑAS */}
      <section className="card">
        <h2>Alertas de campañas detectadas</h2>

        <p>
          Indicadores reportados por múltiples organismos.
        </p>

        {cargando ? (
          <p>Cargando campañas...</p>
        ) : campanas.length === 0 ? (
          <p>
            No se detectaron campañas compartidas entre organismos.
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: "15px",
              marginTop: "20px",
            }}
          >
            {campanas.map((campana, index) => (
              <article
                className="card"
                key={`${campana.indicador}-${index}`}
                style={{
                  border: "1px solid #dc2626",
                  background: "rgba(127, 29, 29, 0.12)",
                }}
              >
                <span className="badge critica">
                  Campaña detectada
                </span>

                <h3 style={{ overflowWrap: "anywhere" }}>
                  {campana.indicador}
                </h3>

                <p>
                  <strong>
                    {campana.reportes}
                  </strong>{" "}
                  reportes relacionados
                </p>

                <p>
                  <strong>
                    {cantidadOrganismos(campana.organismos)}
                  </strong>{" "}
                  organismos involucrados
                </p>

                <small>
                  Último reporte: {fechaFormato(campana.ultimo)}
                </small>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* TABLA DE INCIDENTES */}
      <section className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div>
            <h2>Gestión de incidentes</h2>
            <p>
              Todos los reportes recibidos, ordenados por prioridad.
            </p>
          </div>

          <button
            className="btn"
            onClick={cargarDatos}
            disabled={cargando}
          >
            Actualizar
          </button>
        </div>

        {cargando ? (
          <p>Cargando incidentes...</p>
        ) : reportes.length === 0 ? (
          <p>Todavía no hay incidentes registrados.</p>
        ) : (
          <div style={{ overflowX: "auto", marginTop: "20px" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                textAlign: "left",
                fontSize: "14px",
              }}
            >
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
                    <th
                      key={titulo}
                      style={{
                        padding: "12px",
                        borderBottom: "2px solid #475569",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {titulo}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {reportes.map((reporte) => (
                  <tr key={reporte.id}>
                    <td style={{ padding: "12px" }}>
                      {fechaFormato(reporte.created_at)}
                    </td>

                    <td style={{ padding: "12px" }}>
                      {reporte.organismo || "Sin organismo"}
                    </td>

                    <td style={{ padding: "12px" }}>
                      {TIPOS[reporte.tipo] || reporte.tipo}
                    </td>

                    <td
                      style={{
                        padding: "12px",
                        minWidth: "220px",
                        maxWidth: "320px",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {reporte.descripcion}
                    </td>

                    <td
                      style={{
                        padding: "12px",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {reporte.indicador || "Sin indicador"}
                    </td>

                    <td style={{ padding: "12px" }}>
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

                    <td style={{ padding: "12px" }}>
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
                        <small>Guardando...</small>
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



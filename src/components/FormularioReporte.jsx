
import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

const TIPOS = [
  { value: "phishing", label: "Phishing – Correo o mensaje fraudulento" },
  { value: "ransomware", label: "Ransomware – Secuestro de archivos" },
  { value: "acceso_no_autorizado", label: "Acceso no autorizado" },
  { value: "filtracion", label: "Filtración de información" },
  { value: "caida_servicio", label: "Caída o interrupción de servicio" },
  { value: "otro", label: "Otro incidente" },
];

const PRIORIDADES = {
  critica: "Crítica",
  alta: "Alta",
  media: "Media",
  baja: "Baja",
};

const ESTADOS = {
  nuevo: "Nuevo",
  en_analisis: "En análisis",
  cerrado: "Cerrado",
};

const styles = {
  container: {
    maxWidth: "850px",
    margin: "30px auto",
    padding: "24px",
    color: "var(--text, #e5e7eb)",
  },
  card: {
    background: "var(--card, #1e293b)",
    border: "1px solid #334155",
    borderRadius: "12px",
    padding: "24px",
    marginBottom: "24px",
  },
  label: {
    display: "block",
    marginBottom: "8px",
    fontWeight: "600",
    fontSize: "14px",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    borderRadius: "7px",
    border: "1px solid #475569",
    background: "var(--input-bg, #0f172a)",
    color: "var(--text, #f8fafc)",
    marginBottom: "18px",
    fontSize: "14px",
  },
  button: {
    padding: "12px 20px",
    background: "#2563eb",
    color: "#fff",
    border: "none",
    borderRadius: "7px",
    cursor: "pointer",
    fontWeight: "600",
  },
  message: {
    padding: "13px",
    borderRadius: "7px",
    marginBottom: "18px",
    fontSize: "14px",
  },
};

export default function FormularioReporte() {
  const [form, setForm] = useState({
    tipo: "",
    sistema_afectado: "",
    descripcion: "",
    indicador: "",
    datos_personales: false,
    servicio_caido: false,
  });

  const [reportes, setReportes] = useState([]);
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [cargandoReportes, setCargandoReportes] = useState(true);
  const [error, setError] = useState("");
  const [exito, setExito] = useState(null);

  // Obtener usuario autenticado
  useEffect(() => {
    obtenerUsuario();
  }, []);

  async function obtenerUsuario() {
    setCargandoReportes(true);
    setError("");

    try {
      const { data, error } = await supabase.auth.getUser();

      if (error) throw error;

      if (!data.user) {
        throw new Error("No hay una sesión activa. Iniciá sesión nuevamente.");
      }

      setUsuario(data.user);
      await cargarReportes(data.user.id);
    } catch (err) {
      setError(err.message || "No se pudo verificar la sesión.");
    } finally {
      setCargandoReportes(false);
    }
  }

  // Listar solamente los reportes del usuario actual
  async function cargarReportes(userId) {
    try {
      const { data, error } = await supabase
        .from("reportes")
        .select(
          "id, tipo, prioridad, estado, created_at"
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      setReportes(data || []);
    } catch (err) {
      setError(
        "No se pudieron cargar tus reportes: " + err.message
      );
    }
  }

  function actualizarCampo(e) {
    const { name, value, type, checked } = e.target;

    setForm((anterior) => ({
      ...anterior,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  // Enviar reporte
  async function enviarReporte(e) {
    e.preventDefault();

    setError("");
    setExito(null);

    if (!usuario) {
      setError("No se encontró una sesión activa.");
      return;
    }

    if (!form.tipo) {
      setError("Seleccioná el tipo de incidente.");
      return;
    }

    if (!form.descripcion.trim()) {
      setError("La descripción del incidente es obligatoria.");
      return;
    }

    setCargando(true);

    try {
      // No enviar organismo, prioridad ni estado.
      // La base de datos se encarga de asignarlos.
      const { data, error } = await supabase
        .from("reportes")
        .insert({
          user_id: usuario.id,
          tipo: form.tipo,
          sistema_afectado: form.sistema_afectado.trim() || null,
          descripcion: form.descripcion.trim(),
          indicador: form.indicador.trim() || null,
          datos_personales: form.datos_personales,
          servicio_caido: form.servicio_caido,
        })
        .select("id, prioridad")
        .single();

      if (error) throw error;

      setExito({
        prioridad: data.prioridad,
        id: data.id,
      });

      setForm({
        tipo: "",
        sistema_afectado: "",
        descripcion: "",
        indicador: "",
        datos_personales: false,
        servicio_caido: false,
      });

      await cargarReportes(usuario.id);

    } catch (err) {
      console.error("Error al enviar reporte:", err);

      setError(
        err.message ||
        "Ocurrió un error al enviar el reporte. Intentá nuevamente."
      );
    } finally {
      setCargando(false);
    }
  }

  function fechaFormato(fecha) {
    return new Date(fecha).toLocaleString("es-AR", {
      dateStyle: "short",
      timeStyle: "short",
    });
  }

  return (
    <main style={styles.container}>
      <h2>Reportar ciberincidente</h2>

      <p style={{ color: "#94a3b8", marginBottom: "24px" }}>
        Completá el formulario para registrar un incidente
        de seguridad informática.
      </p>

      {/* ERRORES */}
      {error && (
        <div
          role="alert"
          style={{
            ...styles.message,
            background: "#7f1d1d",
            color: "#fecaca",
            border: "1px solid #ef4444",
          }}
        >
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* CONFIRMACIÓN */}
      {exito && (
        <div
          role="status"
          style={{
            ...styles.message,
            background: "#14532d",
            color: "#bbf7d0",
            border: "1px solid #22c55e",
          }}
        >
          <strong>¡Reporte enviado correctamente!</strong>
          <p>
            Tu incidente fue registrado en Centinela.
          </p>
          <p>
            Prioridad asignada por el sistema:{" "}
            <strong>
              {PRIORIDADES[exito.prioridad] ||
                exito.prioridad ||
                "Pendiente de clasificación"}
            </strong>
          </p>
          <small>ID: {exito.id}</small>
        </div>
      )}

      {/* FORMULARIO */}
      <section style={styles.card}>
        <h3>Información del incidente</h3>

        <form onSubmit={enviarReporte}>
          <label style={styles.label} htmlFor="tipo">
            Tipo de incidente *
          </label>

          <select
            id="tipo"
            name="tipo"
            value={form.tipo}
            onChange={actualizarCampo}
            required
            style={styles.input}
          >
            <option value="">Seleccionar tipo...</option>

            {TIPOS.map((tipo) => (
              <option key={tipo.value} value={tipo.value}>
                {tipo.label}
              </option>
            ))}
          </select>

          <label style={styles.label} htmlFor="sistema_afectado">
            Sistema afectado
          </label>

          <input
            id="sistema_afectado"
            name="sistema_afectado"
            type="text"
            value={form.sistema_afectado}
            onChange={actualizarCampo}
            placeholder="Ej: Servidor, correo institucional, red..."
            style={styles.input}
          />

          <label style={styles.label} htmlFor="descripcion">
            Descripción del incidente *
          </label>

          <textarea
            id="descripcion"
            name="descripcion"
            value={form.descripcion}
            onChange={actualizarCampo}
            required
            rows={5}
            placeholder="Describí qué sucedió, cómo lo detectaste y qué consecuencias observaste..."
            style={{
              ...styles.input,
              resize: "vertical",
              minHeight: "120px",
            }}
          />

          <label style={styles.label} htmlFor="indicador">
            Remitente o dominio sospechoso
          </label>

          <input
            id="indicador"
            name="indicador"
            type="text"
            value={form.indicador}
            onChange={actualizarCampo}
            placeholder="Ej: usuario@dominio.com o dominio-sospechoso.com"
            style={styles.input}
          />

          <div style={{ marginBottom: "18px" }}>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                marginBottom: "15px",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                name="datos_personales"
                checked={form.datos_personales}
                onChange={actualizarCampo}
              />
              ¿El incidente involucra datos personales?
            </label>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                name="servicio_caido"
                checked={form.servicio_caido}
                onChange={actualizarCampo}
              />
              ¿El incidente provocó la caída de un servicio?
            </label>
          </div>

          <button
            type="submit"
            disabled={cargando || !usuario}
            style={{
              ...styles.button,
              width: "100%",
              opacity: cargando || !usuario ? 0.6 : 1,
            }}
          >
            {cargando ? "Enviando reporte..." : "Enviar reporte"}
          </button>
        </form>
      </section>

      {/* HISTORIAL */}
      <section style={styles.card}>
        <h3>Mis reportes</h3>

        <p style={{ color: "#94a3b8", fontSize: "14px" }}>
          Historial de incidentes registrados por tu usuario.
        </p>

        {cargandoReportes ? (
          <p>Cargando reportes...</p>
        ) : reportes.length === 0 ? (
          <p style={{ color: "#94a3b8" }}>
            Todavía no registraste ningún incidente.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "14px",
                textAlign: "left",
              }}
            >
              <thead>
                <tr>
                  {["Fecha", "Tipo", "Prioridad", "Estado"].map(
                    (titulo) => (
                      <th
                        key={titulo}
                        style={{
                          padding: "12px 8px",
                          borderBottom: "1px solid #475569",
                        }}
                      >
                        {titulo}
                      </th>
                    )
                  )}
                </tr>
              </thead>

              <tbody>
                {reportes.map((reporte) => (
                  <tr key={reporte.id}>
                    <td
                      style={{
                        padding: "12px 8px",
                        borderBottom: "1px solid #334155",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {fechaFormato(reporte.created_at)}
                    </td>

                    <td
                      style={{
                        padding: "12px 8px",
                        borderBottom: "1px solid #334155",
                      }}
                    >
                      {TIPOS.find(
                        (t) => t.value === reporte.tipo
                      )?.label || reporte.tipo}
                    </td>

                    <td
                      style={{
                        padding: "12px 8px",
                        borderBottom: "1px solid #334155",
                      }}
                    >
                      {PRIORIDADES[reporte.prioridad] ||
                        reporte.prioridad ||
                        "Sin asignar"}
                    </td>

                    <td
                      style={{
                        padding: "12px 8px",
                        borderBottom: "1px solid #334155",
                      }}
                    >
                      {ESTADOS[reporte.estado] ||
                        reporte.estado ||
                        "Sin estado"}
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

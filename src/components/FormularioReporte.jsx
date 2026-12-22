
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
        .select("id, tipo, prioridad, estado, created_at")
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
    <main className="container">
      <div className="section-header">
        <div>
          <h2>Reportar ciberincidente</h2>
          <p className="muted">
            Completá el formulario para registrar un incidente
            de seguridad informática.
          </p>
        </div>
      </div>

      {/* ERRORES */}
      {error && (
        <div className="alerta error" role="alert">
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* CONFIRMACIÓN */}
      {exito && (
        <div className="alerta exito" role="status">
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
      <section className="card">
        <h3 className="card-title">Información del incidente</h3>

        <form onSubmit={enviarReporte}>
          <div className="form-group">
            <label htmlFor="tipo">
              Tipo de incidente *
            </label>

            <select
              id="tipo"
              name="tipo"
              className="campo"
              value={form.tipo}
              onChange={actualizarCampo}
              required
            >
              <option value="">Seleccionar tipo...</option>

              {TIPOS.map((tipo) => (
                <option key={tipo.value} value={tipo.value}>
                  {tipo.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="sistema_afectado">
              Sistema afectado
            </label>

            <input
              id="sistema_afectado"
              name="sistema_afectado"
              type="text"
              className="campo"
              value={form.sistema_afectado}
              onChange={actualizarCampo}
              placeholder="Ej: Servidor, correo institucional, red..."
            />
          </div>

          <div className="form-group">
            <label htmlFor="descripcion">
              Descripción del incidente *
            </label>

            <textarea
              id="descripcion"
              name="descripcion"
              className="campo"
              value={form.descripcion}
              onChange={actualizarCampo}
              required
              rows={5}
              placeholder="Describí qué sucedió, cómo lo detectaste y qué consecuencias observaste..."
            />
          </div>

          <div className="form-group">
            <label htmlFor="indicador">
              Remitente o dominio sospechoso
            </label>

            <input
              id="indicador"
              name="indicador"
              type="text"
              className="campo"
              value={form.indicador}
              onChange={actualizarCampo}
              autoComplete="off"
              placeholder="Ej: pagos-falsos.com"
            />
          </div>

          <div className="form-group">
            <label className="check">
              <input
                type="checkbox"
                name="datos_personales"
                checked={form.datos_personales}
                onChange={actualizarCampo}
              />
              ¿El incidente involucra datos personales?
            </label>

            <label className="check">
              <input
                type="checkbox"
                name="servicio_caido"
                checked={form.servicio_caido}
                onChange={actualizarCampo}
              />
              ¿El incidente provocó la caída de un servicio?
            </label>
          </div>

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-block"
              disabled={cargando || !usuario}
            >
              {cargando ? "Enviando reporte..." : "Enviar reporte"}
            </button>
          </div>
        </form>
      </section>

      {/* HISTORIAL */}
      <section className="card">
        <h3 className="card-title">Mis reportes</h3>

        <p className="muted">
          Historial de incidentes registrados por tu usuario.
        </p>

        {cargandoReportes ? (
          <p className="muted">Cargando reportes...</p>
        ) : reportes.length === 0 ? (
          <p className="empty-state">
            Todavía no registraste ningún incidente.
          </p>
        ) : (
          <div className="tabla-wrap">
            <table className="tabla">
              <thead>
                <tr>
                  {["Fecha", "Tipo", "Prioridad", "Estado"].map(
                    (titulo) => (
                      <th key={titulo}>
                        {titulo}
                      </th>
                    )
                  )}
                </tr>
              </thead>

              <tbody>
                {reportes.map((reporte) => (
                  <tr key={reporte.id}>
                    <td>
                      {fechaFormato(reporte.created_at)}
                    </td>

                    <td>
                      {TIPOS.find(
                        (t) => t.value === reporte.tipo
                      )?.label || reporte.tipo}
                    </td>

                    <td>
                      <span
                        className={`badge ${
                          reporte.prioridad
                            ? reporte.prioridad
                            : ""
                        }`}
                      >
                        {PRIORIDADES[reporte.prioridad] ||
                          reporte.prioridad ||
                          "Sin asignar"}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`badge estado-${reporte.estado || ""}`}
                      >
                        {ESTADOS[reporte.estado] ||
                          reporte.estado ||
                          "Sin estado"}
                      </span>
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

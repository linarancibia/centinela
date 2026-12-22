
import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import Auth from './components/Auth';
import FormularioReporte from './components/FormularioReporte';
import PanelAnalista from './components/PanelAnalista';
import './index.css';

export default function App() {
  const [session, setSession] = useState(null);
  const [perfil, setPerfil] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;

    async function cargarPerfil(user) {
      if (!user) {
        if (activo) {
          setPerfil(null);
          setError('');
        }
        return;
      }

      const { data, error } = await supabase
        .from('perfiles')
        .select('id, organismo, rol')
        .eq('id', user.id)
        .single();

      if (!activo) return;

      if (error) {
        setError(`No se pudo cargar el perfil: ${error.message}`);
        setPerfil(null);
      } else {
        setError('');
        setPerfil(data);
      }
    }

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, sessionActual) => {
      if (!activo) return;

      setSession(sessionActual);
      setPerfil(null);

      if (!sessionActual) {
        setError('');
        setCargando(false);
        return;
      }

      // Evita realizar consultas dentro del callback de autenticación.
      Promise.resolve().then(() => cargarPerfil(sessionActual.user));
    });

    async function iniciar() {
      const { data, error } = await supabase.auth.getSession();

      if (!activo) return;

      if (error) {
        setError(error.message);
        setCargando(false);
        return;
      }

      setSession(data.session);

      if (data.session) {
        await cargarPerfil(data.session.user);
      }

      if (activo) setCargando(false);
    }

    iniciar();

    return () => {
      activo = false;
      subscription.unsubscribe();
    };
  }, []);

  async function cerrarSesion() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setError(`No se pudo cerrar sesión: ${error.message}`);
    }
  }

  if (cargando) {
    return (
      <main className="auth-container">
        <section className="card auth-card">
          <div className="auth-brand">
            <span className="auth-logo">C</span>
            <span className="auth-overline">CENTRO DE OPERACIONES</span>
          </div>

          <h1 className="auth-heading">Centinela</h1>
          <p className="muted">Iniciando entorno seguro...</p>
          <div className="loading-indicator" aria-label="Cargando" />
        </section>
      </main>
    );
  }

  if (!session) {
    return <Auth />;
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-brand">
          <span className="header-logo">C</span>
          <div className="header-info">
            <h1>Centinela</h1>
            <p>Centro de operaciones de ciberseguridad</p>
          </div>
        </div>

        <div className="header-actions">
          <div className="header-user">
            <span className="status-dot" />
            <div>
              <strong>{perfil?.organismo || 'Organismo'}</strong>
              <span>
                {perfil?.rol === 'analista' ? 'Analista' : 'Reportante'}
              </span>
            </div>
          </div>

          <button className="btn btn-ghost" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="container">
        {error && (
          <div className="alerta error" role="alert">
            {error}
          </div>
        )}

        {perfil?.rol === 'analista' ? (
          <PanelAnalista />
        ) : (
          <FormularioReporte />
        )}
      </main>
    </div>
  );
}

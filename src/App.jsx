
import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import Landing from './components/Landing';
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
      <main className="container">
        <p>Cargando Centinela...</p>
      </main>
    );
  }

  if (!session) {
    return <Landing />;
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Centinela</h1>
          <p>
            {perfil?.organismo || 'Organismo'} ·{' '}
            {perfil?.rol === 'analista' ? 'Analista' : 'Reportante'}
          </p>
        </div>

        <button className="btn" onClick={cerrarSesion}>
          Cerrar sesión
        </button>
      </header>

      {error && <div className="alerta">{error}</div>}

      {perfil?.rol === 'analista' ? (
        <PanelAnalista />
      ) : (
        <FormularioReporte />
      )}
    </div>
  );
}

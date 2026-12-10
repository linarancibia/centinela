
import { useState } from 'react';
import { supabase } from '../supabaseClient';

export default function Auth() {
  const [modo, setModo] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organismo, setOrganismo] = useState('');
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [cargando, setCargando] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMensaje('');
    setCargando(true);

    try {
      if (modo === 'registro') {
        if (!organismo.trim()) {
          throw new Error('Ingresá el nombre del organismo.');
        }

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              organismo: organismo.trim()
            }
          }
        });

        if (error) throw error;

        if (data.session) {
          setMensaje('Registro exitoso. Iniciando sesión...');
        } else {
          setMensaje(
            'Registro exitoso. Revisá tu correo para confirmar la cuenta.'
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });

        if (error) throw error;
      }
    } catch (err) {
      setError(err.message || 'Ocurrió un error de autenticación.');
    } finally {
      setCargando(false);
    }
  }

  function cambiarModo() {
    setModo(modo === 'login' ? 'registro' : 'login');
    setError('');
    setMensaje('');
  }

  return (
    <main className="auth-container">
      <section className="card">
        <h1>Centinela</h1>
        <p>Plataforma de reporte y análisis de ciberincidentes</p>

        <h2>
          {modo === 'login' ? 'Iniciar sesión' : 'Registrar organismo'}
        </h2>

        <form onSubmit={handleSubmit}>
          {modo === 'registro' && (
            <div>
              <label htmlFor="organismo">Nombre del organismo</label>
              <input
                className="campo"
                id="organismo"
                type="text"
                placeholder="Ej: Municipalidad de Rosario"
                value={organismo}
                onChange={(e) => setOrganismo(e.target.value)}
                required
              />
            </div>
          )}

          <div>
            <label htmlFor="email">Correo electrónico</label>
            <input
              className="campo"
              id="email"
              type="email"
              placeholder="organismo@ejemplo.gob.ar"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="password">Contraseña</label>
            <input
              className="campo"
              id="password"
              type="password"
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          {error && <div className="alerta">{error}</div>}
          {mensaje && <div className="alerta">{mensaje}</div>}

          <button className="btn" type="submit" disabled={cargando}>
            {cargando
              ? 'Procesando...'
              : modo === 'login'
                ? 'Ingresar'
                : 'Crear cuenta'}
          </button>
        </form>

        <p>
          {modo === 'login'
            ? '¿Todavía no tenés una cuenta?'
            : '¿Ya tenés una cuenta?'}
        </p>

        <button
          className="btn"
          type="button"
          onClick={cambiarModo}
          disabled={cargando}
        >
          {modo === 'login' ? 'Registrarse' : 'Volver al ingreso'}
        </button>
      </section>
    </main>
  );
}


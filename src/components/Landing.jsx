
import { useEffect, useRef, useState } from 'react';
import Auth from './Auth';

const iconPaths = {
  reports: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h8" />
    </>
  ),
  priority: (
    <>
      <path d="M12 3 2.8 19a1.5 1.5 0 0 0 1.3 2.2h15.8a1.5 1.5 0 0 0 1.3-2.2L12 3Z" />
      <path d="M12 9v4M12 17h.01" />
    </>
  ),
  campaign: (
    <>
      <path d="M3 11v2a2 2 0 0 0 2 2h2l10 5V4L7 9H5a2 2 0 0 0-2 2Z" />
      <path d="M7 15l2 6h4l-3-5M21 9v6M18 10l3-2M18 14l3 2" />
    </>
  ),
  realtime: (
    <>
      <path d="M3 3v18h18" />
      <path d="m7 14 4-4 3 3 6-7" />
      <path d="M16 6h4v4" />
    </>
  ),
  evidence: (
    <>
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  roles: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="10" cy="7" r="4" />
      <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  building: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 21V9h6v12M7 7h.01M17 7h.01M7 11h.01M17 11h.01M7 15h.01M17 15h.01" />
    </>
  ),
  analyst: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4M11 7v8M7 11h8" />
    </>
  ),
  arrow: (
    <>
      <path d="M5 12h14M12 5l7 7-7 7" />
    </>
  )
};

function Icon({ name, size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconPaths[name]}
    </svg>
  );
}

const problems = [
  {
    icon: 'reports',
    title: 'Reportes dispersos',
    description:
      'La información sobre incidentes puede quedar repartida entre correos, mensajes y distintos canales, dificultando su seguimiento.'
  },
  {
    icon: 'priority',
    title: 'Falta de priorización',
    description:
      'Sin criterios comunes, resulta más difícil identificar qué incidentes requieren atención primero.'
  },
  {
    icon: 'campaign',
    title: 'Campañas que pasan desapercibidas',
    description:
      'Incidentes relacionados pueden parecer casos aislados cuando no existe una visión centralizada.'
  }
];

const features = [
  {
    icon: 'reports',
    title: 'Reporte guiado',
    description: 'Registro estructurado de incidentes y sus datos relevantes.'
  },
  {
    icon: 'priority',
    title: 'Prioridad automática',
    description: 'Clasificación de reportes según su nivel de prioridad.'
  },
  {
    icon: 'campaign',
    title: 'Detección de campañas',
    description: 'Visualización de incidentes relacionados para detectar patrones.'
  },
  {
    icon: 'realtime',
    title: 'Panel en tiempo real',
    description: 'Seguimiento centralizado de reportes y estados.'
  },
  {
    icon: 'evidence',
    title: 'Evidencias con hash',
    description: 'Referencia de integridad para las evidencias registradas.'
  },
  {
    icon: 'roles',
    title: 'Roles y permisos',
    description: 'Experiencias diferenciadas para organismos y analistas.'
  }
];

export default function Landing() {
  const [modo, setModo] = useState('login');
  const authRef = useRef(null);

  useEffect(() => {
    const elements = document.querySelectorAll('[data-reveal]');

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      elements.forEach((element) => element.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, []);

  function seleccionarModo(nuevoModo) {
    setModo(nuevoModo);
    authRef.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
      block: 'center'
    });
  }

  return (
    <div className="landing">
      <header className="landing-nav">
        <a className="landing-brand" href="#inicio" aria-label="Centinela, inicio">
          <span className="landing-brand-mark">C</span>
          <span className="landing-brand-name">Centinela</span>
        </a>

        <nav className="landing-nav-actions" aria-label="Acceso">
          <button
            className="landing-button-secondary landing-nav-login"
            type="button"
            onClick={() => seleccionarModo('login')}
          >
            Ingresar
          </button>
          <button
            className="landing-button landing-button-small"
            type="button"
            onClick={() => seleccionarModo('registro')}
          >
            Registrar mi organismo
          </button>
        </nav>
      </header>

      <main>
        <section className="landing-hero" id="inicio">
          <div className="landing-hero-grid">
            <div className="landing-hero-copy" data-reveal>
              <span className="landing-eyebrow">
                <span className="landing-eyebrow-dot" />
                PLATAFORMA DE CIBERSEGURIDAD
              </span>

              <h1>
                Una visión clara.
                <br />
                <span>Una respuesta coordinada.</span>
              </h1>

              <p className="landing-hero-description">
                Plataforma de reporte y análisis de ciberincidentes para
                organismos públicos.
              </p>

              <div className="landing-hero-actions">
                <button
                  className="landing-button"
                  type="button"
                  onClick={() => seleccionarModo('registro')}
                >
                  Registrar mi organismo
                  <Icon name="arrow" size={18} />
                </button>

                <button
                  className="landing-button-secondary"
                  type="button"
                  onClick={() => seleccionarModo('login')}
                >
                  Ya tengo una cuenta
                </button>
              </div>

              <div className="landing-hero-note">
                <span className="landing-note-line" />
                Información centralizada para una gestión más clara.
              </div>
            </div>

            <div className="landing-auth-area" ref={authRef} data-reveal>
              <div className="landing-auth-glow" />
              <div className="landing-auth-card">
                <div className="landing-auth-topline">
                  <span className="landing-auth-status">
                    <span className="landing-eyebrow-dot" />
                    ACCESO AL SISTEMA
                  </span>
                  <span className="landing-auth-lock">ENTORNO SEGURO</span>
                </div>

                <Auth key={modo} modoInicial={modo} />
              </div>
            </div>
          </div>
        </section>

        <section className="landing-preview-section" data-reveal>
          <div className="landing-preview-heading">
            <span className="landing-section-kicker">VISTA DEL SISTEMA</span>
            <h2>Información organizada en un solo lugar.</h2>
            <p>Una representación ilustrativa del entorno de análisis.</p>
          </div>

          <div className="landing-dashboard">
            <div className="landing-dashboard-top">
              <div className="landing-dashboard-brand">
                <span className="landing-mini-mark">C</span>
                <div>
                  <strong>Centinela</strong>
                  <span>Panel de operaciones</span>
                </div>
              </div>
              <span className="landing-live-label">
                <span className="landing-eyebrow-dot" />
                VISTA DE EJEMPLO
              </span>
            </div>

            <div className="landing-dashboard-body">
              <div className="landing-dashboard-alert">
                <span className="landing-alert-icon">
                  <Icon name="campaign" />
                </span>
                <div>
                  <strong>Campaña potencialmente relacionada</strong>
                  <span>Actividad ilustrativa para demostración</span>
                </div>
                <span className="landing-alert-tag">EN ANÁLISIS</span>
              </div>

              <div className="landing-dashboard-stats">
                <div className="landing-stat">
                  <span>Reportes recibidos</span>
                  <strong>—</strong>
                  <small>Datos de ejemplo</small>
                </div>
                <div className="landing-stat">
                  <span>En análisis</span>
                  <strong>—</strong>
                  <small>Datos de ejemplo</small>
                </div>
                <div className="landing-stat">
                  <span>Campañas detectadas</span>
                  <strong>—</strong>
                  <small>Datos de ejemplo</small>
                </div>
              </div>

              <div className="landing-dashboard-bottom">
                <div className="landing-bars-title">
                  <strong>Distribución por prioridad</strong>
                  <span>Ejemplo visual</span>
                </div>
                <div className="landing-bars">
                  <div className="landing-bar-row">
                    <span>Crítica</span>
                    <div className="landing-bar-track">
                      <i className="landing-bar-critical" />
                    </div>
                  </div>
                  <div className="landing-bar-row">
                    <span>Alta</span>
                    <div className="landing-bar-track">
                      <i className="landing-bar-high" />
                    </div>
                  </div>
                  <div className="landing-bar-row">
                    <span>Media</span>
                    <div className="landing-bar-track">
                      <i className="landing-bar-medium" />
                    </div>
                  </div>
                  <div className="landing-bar-row">
                    <span>Baja</span>
                    <div className="landing-bar-track">
                      <i className="landing-bar-low" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="landing-dashboard-caption">
              <span className="landing-caption-dot" />
              Ejemplo ilustrativo
            </div>
          </div>
        </section>

        <section className="landing-section" id="problema">
          <div className="landing-section-heading" data-reveal>
            <span className="landing-section-kicker">EL DESAFÍO</span>
            <h2>El problema no es solo detectar. Es poder conectar.</h2>
            <p>
              Cuando la información está fragmentada, comprender el panorama
              completo se vuelve más difícil.
            </p>
          </div>

          <div className="landing-card-grid landing-three-columns">
            {problems.map((item, index) => (
              <article className="landing-info-card" data-reveal key={item.title}>
                <span className="landing-icon-circle">
                  <Icon name={item.icon} size={23} />
                </span>
                <span className="landing-card-index">0{index + 1}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section landing-process-section">
          <div className="landing-section-heading" data-reveal>
            <span className="landing-section-kicker">EL PROCESO</span>
            <h2>Cómo funciona</h2>
            <p>Un flujo de trabajo pensado para ordenar la respuesta.</p>
          </div>

          <div className="landing-steps">
            <article className="landing-step" data-reveal>
              <span className="landing-step-number">01</span>
              <div className="landing-step-icon">
                <Icon name="reports" size={24} />
              </div>
              <h3>Reportá el incidente</h3>
              <p>El organismo registra el evento mediante un formulario guiado.</p>
            </article>

            <article className="landing-step" data-reveal>
              <span className="landing-step-number">02</span>
              <div className="landing-step-icon">
                <Icon name="priority" size={24} />
              </div>
              <h3>El sistema lo prioriza</h3>
              <p>El reporte se organiza según su nivel de prioridad.</p>
            </article>

            <article className="landing-step" data-reveal>
              <span className="landing-step-number">03</span>
              <div className="landing-step-icon">
                <Icon name="analyst" size={24} />
              </div>
              <h3>El analista detecta campañas</h3>
              <p>El equipo analiza los reportes y busca posibles relaciones.</p>
            </article>
          </div>
        </section>

        <section className="landing-section" id="funcionalidades">
          <div className="landing-section-heading" data-reveal>
            <span className="landing-section-kicker">CAPACIDADES</span>
            <h2>Qué incluye Centinela</h2>
            <p>Herramientas para registrar, organizar y analizar incidentes.</p>
          </div>

          <div className="landing-card-grid landing-feature-grid">
            {features.map((item) => (
              <article className="landing-feature-card" data-reveal key={item.title}>
                <span className="landing-icon-circle">
                  <Icon name={item.icon} size={22} />
                </span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section landing-audience-section">
          <div className="landing-section-heading" data-reveal>
            <span className="landing-section-kicker">DESTINATARIOS</span>
            <h2>Una plataforma, dos perspectivas.</h2>
            <p>Cada perfil cuenta con herramientas orientadas a su función.</p>
          </div>

          <div className="landing-card-grid landing-two-columns">
            <article className="landing-audience-card" data-reveal>
              <span className="landing-icon-circle">
                <Icon name="building" size={25} />
              </span>
              <span className="landing-audience-label">ORGANISMOS</span>
              <h3>Para quienes reportan</h3>
              <p>
                Organismos públicos que necesitan registrar incidentes,
                aportar información y realizar el seguimiento de sus reportes.
              </p>
              <button
                className="landing-inline-link"
                type="button"
                onClick={() => seleccionarModo('registro')}
              >
                Registrar organismo <Icon name="arrow" size={17} />
              </button>
            </article>

            <article className="landing-audience-card" data-reveal>
              <span className="landing-icon-circle">
                <Icon name="analyst" size={25} />
              </span>
              <span className="landing-audience-label">EQUIPO DE ANÁLISIS</span>
              <h3>Para quienes investigan</h3>
              <p>
                Analistas que necesitan visualizar reportes, gestionar estados
                y detectar posibles campañas o patrones relacionados.
              </p>
              <button
                className="landing-inline-link"
                type="button"
                onClick={() => seleccionarModo('login')}
              >
                Ingresar al sistema <Icon name="arrow" size={17} />
              </button>
            </article>
          </div>
        </section>

        <section className="landing-final-cta" data-reveal>
          <span className="landing-section-kicker">CENTINELA</span>
          <h2>La información conectada permite mejores decisiones.</h2>
          <p>Ingresá a la plataforma o registrá tu organismo.</p>
          <div className="landing-hero-actions">
            <button
              className="landing-button"
              type="button"
              onClick={() => seleccionarModo('registro')}
            >
              Registrar mi organismo <Icon name="arrow" size={18} />
            </button>
            <button
              className="landing-button-secondary"
              type="button"
              onClick={() => seleccionarModo('login')}
            >
              Ingresar
            </button>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <a className="landing-brand" href="#inicio">
          <span className="landing-brand-mark">C</span>
          <span>Centinela</span>
        </a>
        <span>Prototipo con datos ficticios</span>
      </footer>
    </div>
  );
}

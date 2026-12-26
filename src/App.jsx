import { useState } from 'react'

const SECCIONES = [
  { id: 'pausa', nombre: 'Pausa' },
  { id: 'explorar', nombre: 'Explorar' },
  { id: 'voces', nombre: 'Voces' },
  { id: 'mi-camino', nombre: 'Mi camino' }
]

function Pantalla({ titulo, texto }) {
  return (
    <main style={{ flex: 1, padding: '24px 20px' }}>
      <h2 style={{ color: 'var(--turquesa)', fontSize: '1.2rem' }}>{titulo}</h2>
      <p style={{ marginTop: '8px' }}>{texto}</p>
    </main>
  )
}

export default function App() {
  const [seccion, setSeccion] = useState('pausa')

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <header
        style={{
          background: 'var(--turquesa)',
          color: 'var(--crema)',
          padding: '20px 20px 28px',
          borderBottomLeftRadius: '50% 24px',
          borderBottomRightRadius: '50% 24px'
        }}
      >
        <h1 style={{ fontSize: '1.4rem', fontWeight: 700 }}>AlmaRed</h1>
        <p style={{ opacity: 0.9, fontSize: '0.95rem' }}>
          Un espacio para volver a mirarte
        </p>
      </header>

      {seccion === 'pausa' && (
        <Pantalla titulo="Pausa" texto="Este es tu momento de pausa." />
      )}
      {seccion === 'explorar' && (
        <Pantalla titulo="Explorar" texto="Terapeutas, sesiones, cursos y talleres." />
      )}
      {seccion === 'voces' && (
        <Pantalla titulo="Voces" texto="Videos de terapeutas, sin venta directa." />
      )}
      {seccion === 'mi-camino' && (
        <Pantalla titulo="Mi camino" texto="Tu espacio como buscador o terapeuta." />
      )}

      <nav
        style={{
          display: 'flex',
          justifyContent: 'space-around',
          background: 'var(--blanco)',
          borderTop: '1px solid var(--turquesa-suave)',
          padding: '12px 8px calc(12px + env(safe-area-inset-bottom))'
        }}
      >
        {SECCIONES.map((s) => (
          <button
            key={s.id}
            onClick={() => setSeccion(s.id)}
            style={{
              fontSize: '0.85rem',
              fontWeight: seccion === s.id ? 700 : 500,
              color: seccion === s.id ? 'var(--turquesa)' : 'var(--salvia)',
              padding: '6px 10px'
            }}
          >
            {s.nombre}
          </button>
        ))}
      </nav>
    </div>
  )
}

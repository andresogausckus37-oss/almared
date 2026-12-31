import { useState } from 'react'
import Pausa from './paginas/Pausa.jsx'
import Explorar from './paginas/Explorar.jsx'
import Voces from './paginas/Voces.jsx'
import MiCamino from './paginas/MiCamino.jsx'

const SECCIONES = [
  { id: 'pausa', nombre: 'Pausa' },
  { id: 'explorar', nombre: 'Explorar' },
  { id: 'voces', nombre: 'Voces' },
  { id: 'mi-camino', nombre: 'Mi camino' }
]

export default function App() {
  const publicacionDestacadaId = new URLSearchParams(window.location.search).get('publicacion')
  const [seccion, setSeccion] = useState('pausa')
  const [perfilTerapeutaId, setPerfilTerapeutaId] = useState(null)

  function verPerfil(id) {
    setPerfilTerapeutaId(id)
    setSeccion('explorar')
  }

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

            {seccion === 'pausa' && <Pausa publicacionDestacadaId={publicacionDestacadaId} verPerfil={verPerfil} />}
      {seccion === 'explorar' && <Explorar key={perfilTerapeutaId || 'explorar'} perfilInicialId={perfilTerapeutaId} />}
      {seccion === 'voces' && <Voces />}
      {seccion === 'mi-camino' && <MiCamino />}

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
            onClick={() => { setPerfilTerapeutaId(null); setSeccion(s.id) }}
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

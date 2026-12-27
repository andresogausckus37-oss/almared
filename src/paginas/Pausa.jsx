import { useEffect, useState } from 'react'

const FONDOS = {
  espiritualidad: '#E7E0F2',
  calma: '#BFE8E2',
  energia: '#F7E3B8',
  naturaleza: '#E3EBDA',
  tarot: '#EADCF0',
  meditacion: '#DCE9F2',
  reiki: '#F2E4DC',
  yoga: '#E8EEDC',
  constelaciones: '#E0E4F2',
  vacia: '#FFFFFF'
}

export default function Pausa() {
  const [publicaciones, setPublicaciones] = useState([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    fetch('/api/pausa')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setPublicaciones(datos.publicaciones)
      })
      .finally(() => setCargando(false))
  }, [])

  return (
    <main style={{ flex: 1, padding: '24px 20px' }}>
      <h2 style={{ color: 'var(--turquesa)', fontSize: '1.2rem' }}>Pausa</h2>
      <p style={{ marginTop: '4px' }}>Este es tu momento de pausa.</p>

            {/* TEMPORAL: botón de prueba, se borra con el formulario real */}
      <button
        onClick={async () => {
          await fetch('/api/pausa', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tipo: 'frase',
              plantilla: 'calma',
              texto: 'Respirá. Este momento también es tuyo.'
            })
          })
          window.location.reload()
        }}
        style={{
          marginTop: '16px',
          background: 'var(--turquesa)',
          color: 'var(--crema)',
          padding: '10px 18px',
          borderRadius: '999px',
          fontWeight: 600
        }}
      >
        Publicar de prueba
      </button>

      {cargando && <p style={{ marginTop: '20px' }}>Cargando…</p>}

      {!cargando && publicaciones.length === 0 && (
        <p style={{ marginTop: '20px' }}>Todavía no hay publicaciones.</p>
      )}

      <div style={{ display: 'grid', gap: '14px', marginTop: '20px' }}>
        {publicaciones.map((p) => (
          <article
            key={p._id}
            style={{
              background: FONDOS[p.plantilla] || '#FFFFFF',
              borderRadius: '14px',
              padding: '18px'
            }}
          >
            <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--turquesa)' }}>
              {p.autorNombre} · {p.tipo}
            </p>
            <p style={{ marginTop: '8px' }}>{p.texto}</p>
          </article>
        ))}
      </div>
    </main>
  )
}

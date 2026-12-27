import { useEffect, useState } from 'react'

export default function Moderacion() {
  const [publicaciones, setPublicaciones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  async function cargar() {
    setCargando(true)
    try {
      const respuesta = await fetch('/api/admin/pausa')
      const datos = await respuesta.json()
      if (!datos.ok) {
        setError(datos.error)
        return
      }
      setPublicaciones(datos.publicaciones)
    } catch {
      setError('No se pudo conectar.')
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargar()
  }, [])

  async function accionar(id, accion) {
    await fetch(`/api/admin/pausa/${id}/${accion}`, { method: 'POST' })
    setPublicaciones((previas) => previas.filter((p) => p._id !== id))
  }

  return (
    <section style={{ marginTop: '32px' }}>
      <h3 style={{ color: 'var(--turquesa)', fontSize: '1.05rem' }}>
        Moderación de Pausa
      </h3>

      {cargando && <p style={{ marginTop: '12px' }}>Cargando…</p>}
      {error && <p style={{ marginTop: '12px', color: '#B3261E' }}>{error}</p>}

      {!cargando && !error && publicaciones.length === 0 && (
        <p style={{ marginTop: '12px' }}>No hay publicaciones en revisión.</p>
      )}

      <div style={{ display: 'grid', gap: '14px', marginTop: '16px' }}>
        {publicaciones.map((p) => (
          <article
            key={p._id}
            style={{
              background: 'var(--blanco)',
              border: '1px solid var(--turquesa-suave)',
              borderRadius: '14px',
              padding: '16px'
            }}
          >
            <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--turquesa)' }}>
              {p.autorNombre} · {p.tipo} · {p.plantilla} · {p.fecha}
            </p>
            <p style={{ marginTop: '8px' }}>{p.texto}</p>
            <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
              <button
                onClick={() => accionar(p._id, 'aprobar')}
                style={{
                  background: 'var(--turquesa)',
                  color: 'var(--crema)',
                  padding: '9px 16px',
                  borderRadius: '999px',
                  fontWeight: 600
                }}
              >
                Aprobar
              </button>
              <button
                onClick={() => accionar(p._id, 'rechazar')}
                style={{
                  border: '1px solid #B3261E',
                  color: '#B3261E',
                  padding: '9px 16px',
                  borderRadius: '999px',
                  fontWeight: 600
                }}
              >
                Rechazar
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

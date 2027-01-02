import { useEffect, useState } from 'react'
import { VideoVoz } from './MiVoz.jsx'

export default function ModeracionVoces() {
  const [voces, setVoces] = useState(null)

  async function cargar() {
    const d = await (await fetch('/api/admin/voces')).json().catch(() => ({}))
    setVoces(d.ok ? d.voces : [])
  }

  useEffect(() => { cargar() }, [])

  async function accion(id, tipo) {
    const r = await fetch(`/api/admin/voces/${id}/accion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion: tipo })
    })
    const d = await r.json().catch(() => ({}))
    if (!d.ok) alert(d.error || 'El servidor no aceptó la acción')
    cargar()
  }

  if (!voces || voces.length === 0) return null

  return (
    <section>
      <h3 style={{ color: 'var(--turquesa)', marginTop: '28px' }}>Moderación de Voces</h3>
      <div style={{ display: 'grid', gap: '14px', marginTop: '14px' }}>
        {voces.map((v) => (
          <article key={v.terapeutaId} style={{ background: 'var(--blanco)', border: '1px solid var(--turquesa-suave)', borderRadius: '14px', padding: '16px' }}>
            <p style={{ fontWeight: 700 }}>{v.nombrePublico}</p>
            <p style={{ fontSize: '0.9rem', opacity: 0.85 }}>{v.disciplinas.join(' · ')}</p>
            <div style={{ marginTop: '12px' }}>
              <VideoVoz videoId={v.videoId} esShort={v.esShort} />
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
              <button onClick={() => accion(v.terapeutaId, 'aprobar')} style={{ background: 'var(--turquesa)', color: 'var(--crema)', padding: '10px 20px', borderRadius: '999px', fontWeight: 600, border: 'none' }}>
                Aprobar
              </button>
              <button onClick={() => accion(v.terapeutaId, 'rechazar')} style={{ border: '1px solid #B3261E', color: '#B3261E', padding: '10px 20px', borderRadius: '999px', fontWeight: 600, background: 'transparent' }}>
                Rechazar
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

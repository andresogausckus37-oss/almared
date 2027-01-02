import { useEffect, useState } from 'react'
import { VideoVoz } from './MiVoz.jsx'

const NOMBRE_DISCIPLINA = {
  reiki: 'Reiki', tarot: 'Tarot', meditacion: 'Meditación', yoga: 'Yoga',
  constelaciones: 'Constelaciones', astrologia: 'Astrología',
  'registros-akashicos': 'Registros Akáshicos', biodescodificacion: 'Biodescodificación',
  'flores-de-bach': 'Flores de Bach', masajes: 'Masajes', sonoterapia: 'Sonoterapia', otra: 'Otra'
}

export default function Voces({ verPerfil }) {
  const [voces, setVoces] = useState(null)

  useEffect(() => {
    fetch('/api/voces').then((r) => r.json())
      .then((d) => setVoces(d.ok ? d.voces : []))
      .catch(() => setVoces([]))
  }, [])

  return (
    <main style={{ flex: 1, padding: '24px 20px' }}>
      <h2 style={{ color: 'var(--turquesa)', fontSize: '1.2rem' }}>Voces</h2>
      <p style={{ marginTop: '8px' }}>
        Videos de presentación de terapeutas. Cada uno responde quién es, qué hace y cómo puede ayudarte.
      </p>
      {!voces && <p style={{ marginTop: '16px' }}>Cargando…</p>}
      {voces && voces.length === 0 && (
        <p style={{ marginTop: '16px' }}>Todavía no hay Voces publicadas.</p>
      )}
      <div style={{ display: 'grid', gap: '18px', marginTop: '18px' }}>
        {(voces || []).map((v) => (
          <article key={v.terapeutaId} style={{ background: 'var(--blanco)', border: '1px solid var(--turquesa-suave)', borderRadius: '16px', padding: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {v.fotoUrl ? (
                <img src={v.fotoUrl} alt={v.nombrePublico} style={{ width: '52px', height: '52px', borderRadius: '999px', objectFit: 'cover' }} />
              ) : (
                <span style={{ width: '52px', height: '52px', borderRadius: '999px', background: 'var(--turquesa)', color: 'var(--crema)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1.3rem' }}>
                  {(v.nombrePublico || '?').trim().charAt(0).toUpperCase()}
                </span>
              )}
              <div>
                <p style={{ fontWeight: 700 }}>{v.nombrePublico}</p>
                <p style={{ fontSize: '0.9rem', opacity: 0.85 }}>
                  {v.disciplinas.map((d) => NOMBRE_DISCIPLINA[d] || d).join(' · ')}
                </p>
              </div>
            </div>
            <div style={{ marginTop: '14px' }}>
              <VideoVoz videoId={v.videoId} esShort={v.esShort} />
            </div>
            <button
              onClick={() => verPerfil && verPerfil(v.terapeutaId)}
              style={{ marginTop: '14px', padding: '11px 22px', borderRadius: '999px', fontWeight: 600, fontSize: '1rem', background: 'var(--turquesa)', color: 'var(--crema)', border: 'none' }}
            >
              Ver perfil
            </button>
          </article>
        ))}
      </div>
    </main>
  )
}

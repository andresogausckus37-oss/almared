import { useEffect, useState } from 'react'
import { PerfilPublico } from './Explorar.jsx'

function Fila({ persona, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'var(--blanco)', border: '1px solid var(--turquesa-suave)', borderRadius: '14px', padding: '12px 14px' }}>
      {persona.fotoUrl ? (
        <img src={persona.fotoUrl} alt={persona.nombre} style={{ width: '44px', height: '44px', borderRadius: '999px', objectFit: 'cover', flexShrink: 0 }} />
      ) : (
        <span style={{ width: '44px', height: '44px', borderRadius: '999px', background: 'var(--turquesa)', color: 'var(--crema)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flexShrink: 0 }}>
          {(persona.nombre || '?').trim().charAt(0).toUpperCase()}
        </span>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontWeight: 700, color: 'var(--turquesa)' }}>{persona.nombre}</p>
        <p style={{ fontSize: '0.85rem', opacity: 0.8 }}>{persona.especialidad}</p>
      </div>
      {children}
    </div>
  )
}

const boton = { background: 'transparent', border: '1px solid var(--turquesa)', borderRadius: '999px', padding: '6px 12px', fontFamily: 'inherit', fontSize: '0.85rem', fontWeight: 600, color: 'var(--turquesa)', cursor: 'pointer', flexShrink: 0 }

export default function Seguimientos() {
  const [seguidos, setSeguidos] = useState([])
  const [seguidores, setSeguidores] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [perfilId, setPerfilId] = useState(null)

  useEffect(() => {
    fetch('/api/cuentas/mis-seguimientos')
      .then((r) => r.json())
      .then((d) => { if (d.ok) { setSeguidos(d.seguidos); setSeguidores(d.seguidores) } })
      .finally(() => setCargando(false))
  }, [])

  async function dejarDeSeguir(p) {
    const r = await fetch(`/api/terapeutas/${p.id}/seguir`, { method: 'POST' })
    const d = await r.json()
    if (d.ok && !d.siguiendo) setSeguidos((lista) => lista.filter((x) => x.id !== p.id))
  }

  function verPerfil(id) {
    setPerfilId(id)
  }

  if (cargando) return null

  return (
    <>
      <h3 style={{ color: 'var(--turquesa)', marginTop: '28px' }}>Seguidos ({seguidos.length})</h3>
      {seguidos.length === 0 ? (
        <p style={{ marginTop: '8px' }}>Todavía no seguís a ningún terapeuta.</p>
      ) : (
        <div style={{ display: 'grid', gap: '10px', marginTop: '12px' }}>
          {seguidos.map((p) => (
            <Fila key={p.id} persona={p}>
              <button type="button" style={boton} onClick={() => verPerfil(p.id)}>Ver perfil</button>
              <button type="button" style={{ ...boton, borderColor: '#B3261E', color: '#B3261E' }} onClick={() => dejarDeSeguir(p)}>Dejar de seguir</button>
            </Fila>
          ))}
        </div>
      )}

      {seguidores && (
        <>
          <h3 style={{ color: 'var(--turquesa)', marginTop: '28px' }}>Seguidores ({seguidores.length})</h3>
          {seguidores.length === 0 ? (
            <p style={{ marginTop: '8px' }}>Todavía nadie te sigue.</p>
          ) : (
            <div style={{ display: 'grid', gap: '10px', marginTop: '12px' }}>
              {seguidores.map((p, i) => (
                <Fila key={i} persona={p}>
                  {p.terapeutaId && (
                    <button type="button" style={boton} onClick={() => verPerfil(p.terapeutaId)}>Ver perfil</button>
                  )}
                </Fila>
              ))}
            </div>
          )}
        </>
      )}

      {perfilId && (
        <div style={{ position: 'fixed', inset: 0, background: 'var(--crema)', overflowY: 'auto', zIndex: 50, padding: '20px' }}>
          <div style={{ maxWidth: '640px', margin: '0 auto' }}>
            <PerfilPublico id={perfilId} volver={() => setPerfilId(null)} />
          </div>
        </div>
      )}
    </>
  )
}

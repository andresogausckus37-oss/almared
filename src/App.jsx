import { useEffect, useRef, useState } from 'react'
import Pausa from './paginas/Pausa.jsx'
import Explorar from './paginas/Explorar.jsx'
import Voces from './paginas/Voces.jsx'
import MiCamino from './paginas/MiCamino.jsx'
import Radio from './paginas/Radio.jsx'

const SECCIONES = [
  { id: 'pausa', nombre: 'Pausa' },
  { id: 'explorar', nombre: 'Explorar' },
  { id: 'voces', nombre: 'Voces' },
  { id: 'mi-camino', nombre: 'Mi camino' }
]

export default function App() {
  const [publicacionDestacadaId, setPublicacionDestacadaId] = useState(() => new URLSearchParams(window.location.search).get('publicacion'))
  const [notificaciones, setNotificaciones] = useState(null)
  const [haySesion, setHaySesion] = useState(false)
  const cargaRef = useRef(0)
  const noLeidasRef = useRef(null)
  const [panelAbierto, setPanelAbierto] = useState(false)
  const [seccion, setSeccion] = useState('pausa')
  const [perfilTerapeutaId, setPerfilTerapeutaId] = useState(null)

  useEffect(() => {
    async function cargarNotificaciones() {
      const carga = ++cargaRef.current
      try {
        const yo = await (await fetch('/api/cuentas/yo')).json()
        if (carga !== cargaRef.current) return
        setHaySesion(Boolean(yo.ok))
        if (!yo.ok) { setNotificaciones(null); return }
        for (let intento = 0; intento < 4; intento++) {
          const datos = await (await fetch('/api/notificaciones')).json()
          if (carga !== cargaRef.current) return
          if (datos.ok) {
            if (noLeidasRef.current !== null && datos.noLeidas > noLeidasRef.current) {
              try {
                const ctx = new (window.AudioContext || window.webkitAudioContext)()
                const osc = ctx.createOscillator()
                const gan = ctx.createGain()
                osc.frequency.value = 880
                gan.gain.setValueAtTime(0.22, ctx.currentTime)
                gan.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
                osc.connect(gan); gan.connect(ctx.destination)
                osc.start(); osc.stop(ctx.currentTime + 0.5)
              } catch {}
            }
            noLeidasRef.current = datos.noLeidas
            setNotificaciones(datos); return
          }
          await new Promise((r) => setTimeout(r, 700))
          if (carga !== cargaRef.current) return
        }
        setNotificaciones((n) => n || { notificaciones: [], noLeidas: 0 })
      } catch {}
    }
    cargarNotificaciones()
    const intervalo = setInterval(cargarNotificaciones, 4000)
    window.addEventListener('almared-sesion', cargarNotificaciones)
    window.addEventListener('focus', cargarNotificaciones)
    return () => {
      clearInterval(intervalo)
      window.removeEventListener('almared-sesion', cargarNotificaciones)
      window.removeEventListener('focus', cargarNotificaciones)
    }
  }, [seccion])

  async function abrirPanel() {
    setPanelAbierto(true)
    try {
      const r = await fetch('/api/notificaciones')
      const datos = await r.json()
      if (datos.ok) setNotificaciones(datos)
      await fetch('/api/notificaciones/leidas', { method: 'POST' })
      setNotificaciones((n) => n ? { ...n, noLeidas: 0 } : n)
    } catch {}
  }

  function tocarNotificacion(n) {
    setPanelAbierto(false)
    if (n.conversacionId || (n.tipo || '').includes('mensaje')) {
      setSeccion('mi-camino')
      setTimeout(() => window.dispatchEvent(new CustomEvent('almared-abrir-chat', { detail: n.conversacionId })), 300)
    } else if (n.publicacionId) {
      setPublicacionDestacadaId(n.publicacionId)
      setSeccion('pausa')
    } else if (n.actorTerapeutaId) {
      verPerfil(n.actorTerapeutaId)
    }
  }

  function textoNotificacion(n) {
    const cita = n.texto ? ` “${n.texto.length > 50 ? n.texto.slice(0, 50) + '…' : n.texto}”` : ''
    if (n.tipo === 'respuesta-pregunta') return `${n.actorNombre} respondió tu pregunta${cita}`
    if (n.tipo === 'me-resuena-publicacion') return n.personas > 1 ? `${n.personas} personas resonaron con tu publicación${cita}` : `${n.actorNombre} resonó con tu publicación${cita}`
    if (n.tipo === 'me-resuena-respuesta') return n.personas > 1 ? `${n.personas} personas resonaron con tu respuesta${cita}` : `${n.actorNombre} resonó con tu respuesta${cita}`
    if (n.tipo === 'nuevo-seguidor') return `${n.actorNombre} empezó a seguirte`
    if (n.tipo === 'publicacion-aprobada') return `Tu publicación ya está en Pausa${cita}`
    if (n.conversacionId || (n.tipo || '').includes('mensaje')) return `${n.actorNombre || 'Alguien'} te envió un mensaje${cita}`
    return 'Tenés una notificación'
  }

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
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 700 }}>AlmaRed</h1>
            <p style={{ opacity: 0.9, fontSize: '0.95rem' }}>
              Un espacio para volver a mirarte
            </p>
          </div>
          {haySesion && (
            <button
              type="button"
              onClick={abrirPanel}
              aria-label="Notificaciones"
              style={{ position: 'relative', background: 'rgba(255,255,255,0.18)', border: 'none', borderRadius: '999px', width: '44px', height: '44px', fontSize: '1.25rem', cursor: 'pointer', flexShrink: 0 }}
            >
              🔔
              {notificaciones?.noLeidas > 0 && (
                <span style={{ position: 'absolute', top: '-4px', right: '-4px', background: '#C99A3C', color: '#fff', borderRadius: '999px', minWidth: '20px', height: '20px', fontSize: '0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 5px' }}>
                  {notificaciones.noLeidas}
                </span>
              )}
            </button>
          )}
        </div>
      </header>

            {seccion === 'pausa' && <Pausa publicacionDestacadaId={publicacionDestacadaId} limpiarDestacada={() => setPublicacionDestacadaId(null)} verPerfil={verPerfil} />}
      {seccion === 'explorar' && <Explorar key={perfilTerapeutaId || 'explorar'} perfilInicialId={perfilTerapeutaId} />}
      {seccion === 'voces' && <Voces verPerfil={verPerfil} />}
      {seccion === 'mi-camino' && <MiCamino />}


      {panelAbierto && (
        <div onClick={() => setPanelAbierto(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(11,85,96,0.55)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '20px', zIndex: 60 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative', width: '100%', maxWidth: '520px', maxHeight: '85dvh', overflowY: 'auto', background: 'var(--crema)', borderRadius: '16px', padding: '20px' }}>
            <button type="button" onClick={() => setPanelAbierto(false)} aria-label="Cerrar" style={{ position: 'absolute', top: '10px', right: '10px', width: '36px', height: '36px', borderRadius: '999px', border: 'none', background: 'rgba(11,85,96,0.1)', color: 'var(--turquesa)', fontSize: '1.1rem', fontWeight: 700, cursor: 'pointer' }}>×</button>
            <h2 style={{ color: 'var(--turquesa)', fontSize: '1.15rem', marginBottom: '14px' }}>Notificaciones</h2>
            {!notificaciones?.notificaciones?.length && <p>Todavía no tenés notificaciones.</p>}
            <div style={{ display: 'grid', gap: '10px' }}>
              {notificaciones?.notificaciones?.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => tocarNotificacion(n)}
                  style={{ textAlign: 'left', background: n.leida ? 'var(--blanco)' : '#E4F0ED', border: 'none', borderRadius: '12px', padding: '12px 14px', fontFamily: 'inherit', fontSize: '0.95rem', cursor: 'pointer', color: 'inherit' }}
                >
                  {textoNotificacion(n)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div style={{ position: 'sticky', bottom: 0, zIndex: 40 }}>
      <Radio />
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
    </div>
  )
}

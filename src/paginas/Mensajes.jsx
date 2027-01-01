import { useEffect, useState } from 'react'

function AvatarChat({ foto, nombre, tamano = 44 }) {
  if (foto) return <img src={foto} alt={nombre} style={{ width: tamano, height: tamano, borderRadius: '999px', objectFit: 'cover', flexShrink: 0 }} />
  return (
    <span style={{ width: tamano, height: tamano, borderRadius: '999px', background: 'var(--turquesa)', color: 'var(--crema)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: tamano * 0.42, flexShrink: 0 }}>
      {(nombre || '?').trim().charAt(0).toUpperCase()}
    </span>
  )
}

export function IniciarChat({ terapeutaId, destino, textoInicial = '', etiqueta, titulo, estiloBoton }) {
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState(textoInicial)
  const [error, setError] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [conversacionNuevaId, setConversacionNuevaId] = useState(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar() {
    setError('')
    setEnviando(true)
    const respuesta = await fetch('/api/chat/iniciar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ terapeutaId, destino, texto })
    })
    const datos = await respuesta.json()
    setEnviando(false)
    if (!datos.ok) {
      setError(datos.error)
      return
    }
    setConversacionNuevaId(datos.conversacionId || null)
    setEnviado(true)
    window.dispatchEvent(new Event('almared-chat-actualizar'))
  }

  return (
    <>
      <button
        onClick={() => { setAbierto(true); setEnviado(false); setError(''); setTexto(textoInicial) }}
        style={estiloBoton || { padding: '11px 22px', borderRadius: '999px', fontWeight: 600, fontSize: '1rem', background: 'var(--turquesa)', color: 'var(--crema)', border: '1px solid var(--turquesa)' }}
      >
        {etiqueta}
      </button>
      {abierto && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 50 }}>
          <div style={{ background: 'var(--blanco)', borderRadius: '16px', padding: '20px', width: '100%', maxWidth: '420px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ color: 'var(--turquesa)', fontSize: '1.05rem' }}>{titulo || etiqueta}</h3>
              <button onClick={() => setAbierto(false)} style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--turquesa)' }}>×</button>
            </div>
            {enviado ? (
              <>
                <p style={{ marginTop: '14px' }}>Mensaje enviado.</p>
              </>
            ) : (
              <>
                <textarea
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  rows={4}
                  placeholder="Escribí tu mensaje"
                  style={{ width: '100%', marginTop: '14px', padding: '12px', borderRadius: '10px', border: '1px solid var(--turquesa-suave)', fontSize: '1rem', fontFamily: 'inherit', resize: 'vertical' }}
                />
                {error && <p style={{ marginTop: '8px', color: '#B3261E' }}>{error}</p>}
                <button
                  onClick={enviar}
                  disabled={enviando || !texto.trim()}
                  style={{ marginTop: '14px', width: '100%', padding: '12px', borderRadius: '999px', fontWeight: 600, fontSize: '1rem', background: 'var(--turquesa)', color: 'var(--crema)' }}
                >
                  {enviando ? 'Enviando…' : 'Enviar'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function Conversacion({ id, volver }) {
  const [datos, setDatos] = useState(null)
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')

  async function cargar() {
    const respuesta = await fetch(`/api/chat/${id}`, { cache: 'no-store' })
    const d = await respuesta.json()
    if (d.ok) setDatos(d)
    else setError(d.error)
  }

  useEffect(() => {
    cargar()
    const intervalo = setInterval(cargar, 10000)
    return () => clearInterval(intervalo)
  }, [id])

  async function enviar() {
    if (!texto.trim()) return
    setError('')
    const respuesta = await fetch(`/api/chat/${id}/mensajes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texto })
    })
    const d = await respuesta.json()
    if (!d.ok) {
      setError(d.error)
      return
    }
    const enviado = texto
    setTexto('')
    setDatos((d) => d ? { ...d, mensajes: [...d.mensajes, { id: 'tmp-' + Date.now(), texto: enviado, mio: true, creadoEn: new Date().toISOString() }] } : d)
    cargar()
  }

  if (!datos) return <p style={{ marginTop: '16px' }}>{error || 'Cargando…'}</p>
  const c = datos.conversacion

  return (
    <div style={{ marginTop: '16px' }}>
      <button onClick={volver} style={{ color: 'var(--turquesa)', fontWeight: 600, fontSize: '1rem' }}>
        ← Volver a Mensajes
      </button>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '14px' }}>
        <AvatarChat foto={c.fotoUrl} nombre={c.nombre} />
        <div>
          <p style={{ fontWeight: 700 }}>{c.nombre}</p>
          {c.esAlmaRed && (
            <p style={{ fontSize: '0.85rem', opacity: 0.85 }}>
              {c.enLinea ? 'En línea · lunes a sábado de 9 a 18' : 'Ausente · lunes a sábado de 9 a 18'}
            </p>
          )}
        </div>
      </div>
      <div style={{ display: 'grid', gap: '8px', marginTop: '16px' }}>
        {datos.mensajes.map((m) => (
          <div
            key={m.id}
            style={{
              justifySelf: m.mio ? 'end' : 'start',
              maxWidth: '85%',
              overflowWrap: 'anywhere',
              boxSizing: 'border-box',
              padding: '10px 14px',
              borderRadius: '14px',
              background: m.mio ? 'var(--turquesa)' : 'var(--blanco)',
              border: m.mio ? 'none' : '1px solid var(--turquesa-suave)',
              color: m.mio ? 'var(--crema)' : 'inherit'
            }}
          >
            <p>{m.texto}</p>
            <p style={{ fontSize: '0.75rem', opacity: 0.75, marginTop: '4px' }}>
              {new Date(m.creadoEn).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}
            </p>
          </div>
        ))}
      </div>
      {error && <p style={{ marginTop: '10px', color: '#B3261E' }}>{error}</p>}
      <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') enviar() }}
          placeholder="Escribí un mensaje"
          style={{ flex: 1, padding: '12px', borderRadius: '999px', border: '1px solid var(--turquesa-suave)', fontSize: '1rem', fontFamily: 'inherit' }}
        />
        <button
          onClick={enviar}
          style={{ padding: '12px 20px', borderRadius: '999px', fontWeight: 600, background: 'var(--turquesa)', color: 'var(--crema)' }}
        >
          Enviar
        </button>
      </div>
    </div>
  )
}

export default function Mensajes() {
  const [conversaciones, setConversaciones] = useState(null)
  const [abiertaId, setAbiertaId] = useState(null)
  const [esAdmin, setEsAdmin] = useState(false)

  useEffect(() => {
    fetch('/api/cuentas/yo').then((r) => r.json()).then((d) => { if (d.ok) setEsAdmin(Boolean(d.usuario?.esAdmin)) }).catch(() => {})
    function abrir(e) {
      if (e.detail) setAbiertaId(e.detail)
      setTimeout(() => document.getElementById('mensajes-almared')?.scrollIntoView({ behavior: 'smooth' }), 100)
    }
    window.addEventListener('almared-abrir-chat', abrir)
    window.addEventListener('almared-chat-actualizar', cargar)
    return () => { window.removeEventListener('almared-abrir-chat', abrir); window.removeEventListener('almared-chat-actualizar', cargar) }
  }, [])

  async function cargar() {
    const respuesta = await fetch('/api/chat')
    const d = await respuesta.json()
    if (d.ok) setConversaciones(d.conversaciones)
  }

  useEffect(() => { cargar() }, [abiertaId])

  return (
    <section id="mensajes-almared">
      <h3 style={{ color: 'var(--turquesa)', marginTop: '28px' }}>Mensajes</h3>
      {abiertaId ? (
        <Conversacion id={abiertaId} volver={() => setAbiertaId(null)} />
      ) : (
        <>
          {!esAdmin && conversaciones && !conversaciones.some((c) => c.esAlmaRed) && (
            <div style={{ marginTop: '14px' }}>
              <IniciarChat destino="almared" etiqueta="Escribir a AlmaRed" titulo="Escribir a AlmaRed" />
            </div>
          )}
          {!conversaciones && <p style={{ marginTop: '14px' }}>Cargando…</p>}
          {conversaciones && conversaciones.length === 0 && (
            <p style={{ marginTop: '14px' }}>Todavía no tenés conversaciones.</p>
          )}
          <div style={{ display: 'grid', gap: '10px', marginTop: '14px' }}>
            {(conversaciones || []).map((c) => (
              <button
                key={c.id}
                onClick={() => setAbiertaId(c.id)}
                style={{ display: 'flex', alignItems: 'center', gap: '12px', textAlign: 'left', width: '100%', boxSizing: 'border-box', overflow: 'hidden', background: 'var(--blanco)', border: '1px solid var(--turquesa-suave)', borderRadius: '14px', padding: '14px', fontFamily: 'inherit', fontSize: '1rem' }}
              >
                <AvatarChat foto={c.fotoUrl} nombre={c.nombre} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontWeight: 700 }}>
                    {c.nombre}
                    {c.esAlmaRed && (
                      <span style={{ fontWeight: 400, fontSize: '0.85rem', opacity: 0.85 }}>
                        {' '}· {c.enLinea ? 'En línea' : 'Ausente'}
                      </span>
                    )}
                  </span>
                  <span style={{ display: 'block', opacity: 0.85, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {c.ultimoTexto}
                  </span>
                </span>
                {c.noLeidos > 0 && (
                  <span style={{ background: 'var(--dorado)', color: 'var(--blanco)', borderRadius: '999px', padding: '2px 9px', fontWeight: 700, fontSize: '0.85rem' }}>
                    {c.noLeidos}
                  </span>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

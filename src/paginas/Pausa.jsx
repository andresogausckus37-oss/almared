import { useEffect, useState } from 'react'

const PLANTILLAS = {
  vacio: { fondo: '#FFFFFF', simbolo: '' },
  luna: { fondo: 'linear-gradient(135deg, #DCE6F2, #B9CBE8)', simbolo: '☾' },
  sol: { fondo: 'linear-gradient(135deg, #FBEBC8, #F7DFA7)', simbolo: '☀' },
  cielo: { fondo: 'linear-gradient(135deg, #D9EEF5, #BFE3F0)', simbolo: '☁' },
  bosque: { fondo: 'linear-gradient(135deg, #E2EED8, #C9DFC0)', simbolo: '🌿' },
  tarot: { fondo: 'linear-gradient(135deg, #EFE3F5, #DECDF0)', simbolo: '✦' },
  yoga: { fondo: 'linear-gradient(135deg, #EDF2E2, #DCE8CC)', simbolo: '🧘' },
  reiki: { fondo: 'linear-gradient(135deg, #F7EAE2, #F0D9CC)', simbolo: '🪷' },
  meditacion: { fondo: 'linear-gradient(135deg, #E7E3F5, #D5CDEF)', simbolo: 'ॐ' },
  astrologia: { fondo: 'linear-gradient(135deg, #E0E6F5, #C6D2EE)', simbolo: '☸' }
}

// Plantillas anteriores, para las publicaciones ya hechas
const ALIAS_PLANTILLA = {
  espiritualidad: 'astrologia', calma: 'cielo', energia: 'sol',
  naturaleza: 'bosque', constelaciones: 'luna', vacia: 'vacio'
}

function plantillaDe(p) {
  return PLANTILLAS[p.plantilla] || PLANTILLAS[ALIAS_PLANTILLA[p.plantilla]] || PLANTILLAS.vacio
}

const campo = {
  width: '100%',
  padding: '12px',
  borderRadius: '10px',
  border: '1px solid var(--turquesa-suave)',
  fontSize: '1rem',
  fontFamily: 'inherit',
  background: 'var(--blanco)'
}

export default function Pausa({ publicacionDestacadaId, limpiarDestacada, verPerfil }) {
  const [destacadaId, setDestacadaId] = useState(() => publicacionDestacadaId || new URLSearchParams(window.location.search).get('publicacion'))
  const [publicaciones, setPublicaciones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [usuario, setUsuario] = useState(null)
  const [tipo, setTipo] = useState('frase')
  const [plantilla, setPlantilla] = useState('cielo')
  const [texto, setTexto] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [respuestasTexto, setRespuestasTexto] = useState({})
  const [vibrando, setVibrando] = useState('')
  const [aviso, setAviso] = useState('')
  const [modalAbierto, setModalAbierto] = useState(!!destacadaId)
  const [confirmandoEliminarId, setConfirmandoEliminarId] = useState('')

  useEffect(() => {
    if (publicacionDestacadaId) {
      setDestacadaId(publicacionDestacadaId)
      setModalAbierto(true)
      if (limpiarDestacada) limpiarDestacada()
    }
  }, [publicacionDestacadaId])

  useEffect(() => {
    fetch('/api/pausa')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setPublicaciones(datos.publicaciones)
      })
      .finally(() => setCargando(false))

    function cargarUsuario() {
      fetch('/api/cuentas/yo')
        .then((r) => r.json())
        .then((datos) => setUsuario(datos.ok ? datos.usuario : null))
        .catch(() => {})
    }
    cargarUsuario()
    window.addEventListener('almared-sesion', cargarUsuario)
    return () => window.removeEventListener('almared-sesion', cargarUsuario)
  }, [])

  async function publicar(e) {
    e.preventDefault()
    setError('')
    setMensaje('')
    setEnviando(true)
    try {
      const respuesta = await fetch('/api/pausa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo, plantilla, texto })
      })
      const datos = await respuesta.json()
      if (!datos.ok) {
        setError(datos.error)
        return
      }
      setTexto('')
      setMensaje(datos.estado === 'aprobada' ? 'Tu publicación ya está en Pausa.' : 'Gracias por compartir. Tu publicación quedó en revisión.')
    } catch {
      setError('No se pudo conectar. Probá de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  async function reaccionar(p, tipo) {
    if (!usuario) { setAviso('Para reaccionar, creá tu cuenta o ingresá desde Mi camino.'); return }
    if (tipo === 'me-resuena') {
      setVibrando(p._id)
      setTimeout(() => setVibrando(''), 650)
    }
    try {
      const r = await fetch(`/api/pausa/${p._id}/reaccion`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo })
      })
      const datos = await r.json()
      if (!datos.ok) { setAviso(datos.error); return }
      setPublicaciones((lista) => lista.map((x) => x._id !== p._id ? x : tipo === 'me-resuena'
        ? { ...x, meResuena: { cantidad: datos.cantidad, yo: datos.activa } }
        : { ...x, guardada: datos.activa, guardadas: datos.cantidad }))
    } catch { setAviso('No se pudo conectar. Probá de nuevo.') }
  }

  async function reaccionarRespuesta(p, respuesta) {
    if (!usuario) { setAviso('Para reaccionar, creá tu cuenta o ingresá desde Mi camino.'); return }
    setVibrando(respuesta._id)
    setTimeout(() => setVibrando(''), 650)
    try {
      const r = await fetch(`/api/pausa/respuestas/${respuesta._id}/reaccion`, { method: 'POST' })
      const datos = await r.json()
      if (!datos.ok) { setAviso(datos.error); return }
      setPublicaciones((lista) => lista.map((x) => x._id !== p._id ? x : {
        ...x,
        respuestas: x.respuestas.map((y) => y._id === respuesta._id
          ? { ...y, meResuena: { cantidad: datos.cantidad, yo: datos.activa } } : y)
      }))
    } catch { setAviso('No se pudo conectar. Probá de nuevo.') }
  }

  async function compartir(p) {
    if (!usuario) { setAviso('Para compartir, creá tu cuenta o ingresá desde Mi camino.'); return }
    const texto = `"${p.texto}" — ${p.autorNombre}`
    const enlace = `${window.location.origin}/?publicacion=${p._id}`
    try {
      const r = await fetch(`/api/pausa/${p._id}/compartir`, { method: 'POST' })
      const datos = await r.json()
            if (datos.ok) setPublicaciones((lista) => lista.map((x) => x._id === p._id ? { ...x, compartidos: datos.cantidad } : x))
      else setAviso('No se registró el compartido: ' + datos.error)
    } catch { setAviso('No se registró el compartido: sin conexión con el servidor') }
    try {
      if (navigator.share) await navigator.share({ title: 'AlmaRed · Pausa', text: texto, url: enlace })
      else { await navigator.clipboard.writeText(`${texto} ${enlace}`); setAviso('Copiado para compartir.') }
    } catch {}
  }

  async function responder(e, p) {
    e.preventDefault()
    const texto = (respuestasTexto[p._id] || '').trim()
    if (!texto) return
    try {
      const r = await fetch(`/api/pausa/${p._id}/respuestas`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texto })
      })
      const datos = await r.json()
      if (!datos.ok) { setAviso(datos.error); return }
      setRespuestasTexto((v) => ({ ...v, [p._id]: '' }))
      setPublicaciones((lista) => lista.map((x) => x._id === p._id
        ? { ...x, respuestas: [...(x.respuestas || []), datos.respuesta] } : x))
    } catch { setAviso('No se pudo conectar. Probá de nuevo.') }
  }


  async function eliminarPublicacion(p) {
    try {
      const r = await fetch(`/api/pausa/${p._id}/eliminar`, { method: 'POST' })
      const datos = await r.json()
      if (datos.ok) {
        setPublicaciones((lista) => lista.filter((x) => x._id !== p._id))
        setModalAbierto(false)
        setAviso('Publicación eliminada.')
      } else {
        setAviso(datos.error || 'No se pudo eliminar.')
      }
    } catch { setAviso('No se pudo eliminar.') }
    setConfirmandoEliminarId('')
  }

  function tarjeta(p) {
    return (
          <article
            key={p._id}
            style={{
              background: plantillaDe(p).fondo,
              position: 'relative',
              overflow: 'hidden',
              borderRadius: '14px',
              padding: '18px'
            }}
          >
            {plantillaDe(p).simbolo && (
              <span aria-hidden="true" style={{ position: 'absolute', top: '-18px', right: '6px', fontSize: '96px', lineHeight: 1, opacity: 0.22, pointerEvents: 'none' }}>
                {plantillaDe(p).simbolo}
              </span>
            )}
            <p style={{ marginTop: '8px', fontSize: '1.05rem', position: 'relative', paddingRight: '64px' }}>{p.texto}</p>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '16px' }}>
              {p.autorFoto ? (
                <img src={p.autorFoto} alt={p.autorNombre} style={{ width: '44px', height: '44px', borderRadius: '999px', objectFit: 'cover' }} />
              ) : (
                <span style={{ width: '44px', height: '44px', borderRadius: '999px', background: 'var(--turquesa)', color: 'var(--crema)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flexShrink: 0 }}>
                  {(p.autorNombre || '?').trim().charAt(0).toUpperCase()}
                </span>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontWeight: 700, color: 'var(--turquesa)' }}>{p.autorNombre}</p>
                <p style={{ fontSize: '0.85rem', opacity: 0.8 }}>{p.autorEspecialidad || (p.autorNombre === 'AlmaRed' ? 'AlmaRed' : 'Buscador')}</p>
              </div>
              <span style={{ background: 'rgba(255,255,255,0.65)', borderRadius: '999px', padding: '5px 10px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--turquesa)', textTransform: 'capitalize' }}>{p.tipo}</span>
              {p.autorTerapeutaId && verPerfil && (
                <button type="button" onClick={() => verPerfil(p.autorTerapeutaId)} style={{ background: 'transparent', border: '1px solid var(--turquesa)', borderRadius: '999px', padding: '6px 12px', fontFamily: 'inherit', fontSize: '0.85rem', fontWeight: 600, color: 'var(--turquesa)', cursor: 'pointer' }}>
                  Ver perfil
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '14px' }}>
              <button type="button" style={botonReaccion} onClick={() => reaccionar(p, 'me-resuena')}>
                <span style={{ display: 'inline-block', animation: vibrando === p._id ? 'resuena 0.65s ease' : 'none', color: p.meResuena?.yo ? '#C99A3C' : 'inherit' }}>{p.meResuena?.yo ? '♥' : '♡'}</span>
                Me resuena
              </button>
              <button type="button" style={botonReaccion} onClick={() => reaccionar(p, 'guardar')}>
                <span>{p.guardada ? '🔖' : '☆'}</span>
                {p.guardada ? 'Guardada' : 'Guardar'}
              </button>
              <button type="button" style={botonReaccion} onClick={() => compartir(p)}>
                <span>↗</span> Compartir
              </button>
              {(p.esPropia || usuario?.esAdmin) && confirmandoEliminarId !== p._id && (
                <button type="button" style={{ ...botonReaccion, color: '#B3261E' }} onClick={() => setConfirmandoEliminarId(p._id)}>
                  Eliminar
                </button>
              )}
            </div>
            {confirmandoEliminarId === p._id && (
              <p style={{ marginTop: '12px', fontSize: '0.9rem', position: 'relative' }}>
                ¿Seguro? Se borra también de las guardadas de otras personas.{' '}
                <button type="button" onClick={() => eliminarPublicacion(p)} style={{ color: '#B3261E', fontWeight: 700, fontSize: '0.9rem' }}>Sí, eliminar</button>
                {' · '}
                <button type="button" onClick={() => setConfirmandoEliminarId('')} style={{ color: 'var(--turquesa)', fontWeight: 600, fontSize: '0.9rem' }}>Cancelar</button>
              </p>
            )}

            {p.respuestas?.length > 0 && (
              <div style={{ display: 'grid', gap: '10px', marginTop: '16px' }}>
                {p.respuestas.map((r) => (
                  <div key={r._id} style={{ background: 'rgba(255,255,255,0.65)', borderRadius: '12px', padding: '12px' }}>
                    <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--turquesa)' }}>{r.autorNombre}</p>
                    <p style={{ marginTop: '4px' }}>{r.texto}</p>
                    <button type="button" style={{ ...botonReaccion, marginTop: '8px' }} onClick={() => reaccionarRespuesta(p, r)}>
                      <span style={{ display: 'inline-block', animation: vibrando === r._id ? 'resuena 0.65s ease' : 'none', color: r.meResuena?.yo ? '#C99A3C' : 'inherit' }}>{r.meResuena?.yo ? '♥' : '♡'}</span>
                      Me resuena
                    </button>
                  </div>
                ))}
              </div>
            )}

            {p.tipo === 'pregunta' && usuario && !p.esPropia && !p.respuestas?.some((r) => r.esPropia) && (
              <form onSubmit={(e) => responder(e, p)} style={{ display: 'grid', gap: '8px', marginTop: '14px' }}>
                <textarea
                  style={{ ...campo, minHeight: '80px', resize: 'vertical' }}
                  placeholder="Respondé desde tu experiencia, sin contactos ni enlaces…"
                  maxLength={500}
                  value={respuestasTexto[p._id] || ''}
                  onChange={(e) => setRespuestasTexto((v) => ({ ...v, [p._id]: e.target.value }))}
                />
                <button type="submit" style={{ background: 'var(--turquesa)', color: 'var(--crema)', padding: '11px', borderRadius: '999px', fontWeight: 600, fontSize: '1rem', border: 'none' }}>
                  Responder
                </button>
              </form>
            )}
          </article>
    )
  }

  const publicacionModal = publicaciones.find((p) => p._id === destacadaId)

  useEffect(() => {
    if (modalAbierto && destacadaId && !cargando && !publicacionModal) {
      fetch('/api/pausa')
        .then((r) => r.json())
        .then((datos) => { if (datos.ok) setPublicaciones(datos.publicaciones) })
        .catch(() => {})
    }
  }, [modalAbierto, destacadaId])

  function cerrarModal() {
    setModalAbierto(false)
    window.history.replaceState(null, '', window.location.pathname)
  }

  const botonReaccion = {
    display: 'inline-flex', alignItems: 'center', gap: '6px',
    background: 'rgba(255,255,255,0.65)', border: 'none', borderRadius: '999px',
    padding: '7px 12px', fontFamily: 'inherit', fontSize: '0.9rem',
    color: 'var(--turquesa)', cursor: 'pointer'
  }


  return (
    <main style={{ flex: 1, padding: '24px 20px' }}>
      <h2 style={{ color: 'var(--turquesa)', fontSize: '1.2rem' }}>{usuario ? `Hola, ${usuario.nombre.split(' ')[0]}` : 'Pausa'}</h2>
      <p style={{ marginTop: '4px' }}>Este es tu momento de pausa.</p>
      <style>{`@keyframes resuena { 0%{transform:scale(1)} 30%{transform:scale(1.45)} 55%{transform:scale(0.9)} 75%{transform:scale(1.2)} 100%{transform:scale(1)} }`}</style>
      {aviso && <p style={{ marginTop: '12px', color: 'var(--turquesa)', fontWeight: 600 }}>{aviso}</p>}

      {usuario ? (
        <form
          onSubmit={publicar}
          style={{ display: 'grid', gap: '12px', marginTop: '20px' }}
        >
          <p>
            Compartí algo que te haya hecho bien. Para buscar terapeuta, usá
            Explorar. Podés publicar una vez por día.
          </p>
          <select style={campo} value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="frase">Frase</option>
            <option value="reflexion">Reflexión</option>
            <option value="practica">Práctica</option>
            <option value="tip">Tip</option>
            <option value="pregunta">Pregunta</option>
          </select>
          <select
            style={campo}
            value={plantilla}
            onChange={(e) => setPlantilla(e.target.value)}
          >
            <option value="vacio">Vacío</option>
            <option value="luna">Luna</option>
            <option value="sol">Sol</option>
            <option value="cielo">Cielo</option>
            <option value="bosque">Bosque</option>
            <option value="tarot">Tarot</option>
            <option value="yoga">Yoga</option>
            <option value="reiki">Reiki</option>
            <option value="meditacion">Meditación</option>
            <option value="astrologia">Astrología</option>
          </select>
          <textarea
            style={{ ...campo, minHeight: '110px', resize: 'vertical' }}
            placeholder="Escribí tu publicación…"
            maxLength={500}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          {error && <p style={{ color: '#B3261E' }}>{error}</p>}
          {mensaje && <p style={{ color: 'var(--turquesa)', fontWeight: 600 }}>{mensaje}</p>}
          <button
            type="submit"
            disabled={enviando}
            style={{
              background: 'var(--turquesa)',
              color: 'var(--crema)',
              padding: '13px',
              borderRadius: '999px',
              fontWeight: 600,
              fontSize: '1rem'
            }}
          >
            {enviando ? 'Un momento…' : 'Publicar en Pausa'}
          </button>
        </form>
      ) : (
        <p style={{ marginTop: '16px' }}>
          Para publicar, creá tu cuenta o ingresá desde Mi camino.
        </p>
      )}

      {cargando && <p style={{ marginTop: '24px' }}>Cargando…</p>}

      {!cargando && publicaciones.length === 0 && (
        <p style={{ marginTop: '24px' }}>Todavía no hay publicaciones.</p>
      )}

      <div style={{ display: 'grid', gap: '14px', marginTop: '24px' }}>
        {publicaciones.map((p) => tarjeta(p))}
      </div>

      {modalAbierto && publicacionModal && (
        <div onClick={cerrarModal} style={{ position: 'fixed', inset: 0, background: 'rgba(11,85,96,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 50 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative', width: '100%', maxWidth: '560px', maxHeight: '90dvh', overflowY: 'auto', borderRadius: '14px' }}>
            <button type="button" onClick={cerrarModal} aria-label="Cerrar" style={{ position: 'absolute', top: '10px', right: '10px', zIndex: 1, width: '36px', height: '36px', borderRadius: '999px', border: 'none', background: 'rgba(255,255,255,0.85)', color: 'var(--turquesa)', fontSize: '1.1rem', fontWeight: 700, cursor: 'pointer' }}>×</button>
            {tarjeta(publicacionModal)}
            {aviso && <p style={{ marginTop: '10px', background: 'var(--crema)', borderRadius: '10px', padding: '10px 12px', color: 'var(--turquesa)', fontWeight: 600 }}>{aviso}</p>}
          </div>
        </div>
      )}
    </main>
  )
}

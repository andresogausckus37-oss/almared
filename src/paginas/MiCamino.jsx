import { useEffect, useState } from 'react'
import Moderacion from './Moderacion.jsx'
import PerfilTerapeuta from './PerfilTerapeuta.jsx'
import MisSesiones from './MisSesiones.jsx'
import ModeracionSesiones from './ModeracionSesiones.jsx'
import Seguimientos from './Seguimientos.jsx'
import ModeracionVoces from './ModeracionVoces.jsx'
import AdminRadio from './AdminRadio.jsx'
import Mensajes from './Mensajes.jsx'
import MiVoz from './MiVoz.jsx'

const campo = {
  width: '100%',
  padding: '12px',
  borderRadius: '10px',
  border: '1px solid var(--turquesa-suave)',
  fontSize: '1rem',
  fontFamily: 'inherit',
  background: 'var(--blanco)'
}

const ESTADOS = {
  pendiente: 'En revisión',
  'en-revision': 'En revisión',
  aprobada: 'Publicada',
  rechazada: 'No aprobada',
  oculta: 'Oculta'
}

function MiPausa() {
  const [misPublicaciones, setMisPublicaciones] = useState([])
  const [guardadas, setGuardadas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [confirmandoId, setConfirmandoId] = useState('')

  useEffect(() => {
    fetch('/api/mi-camino/pausa')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) {
          setMisPublicaciones(datos.misPublicaciones)
          setGuardadas(datos.guardadas)
        }
      })
      .finally(() => setCargando(false))
  }, [])

  async function eliminar(p) {
    try {
      const r = await fetch(`/api/pausa/${p._id}/eliminar`, { method: 'POST' })
      const datos = await r.json()
      if (datos.ok) {
        setMisPublicaciones((lista) => lista.filter((x) => x._id !== p._id))
        setGuardadas((lista) => lista.filter((x) => x._id !== p._id))
      }
    } catch {}
    setConfirmandoId('')
  }

  async function quitarGuardada(p) {
    try {
      const r = await fetch(`/api/pausa/${p._id}/reaccion`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo: 'guardar' })
      })
      const datos = await r.json()
      if (datos.ok && !datos.activa) {
        setGuardadas((lista) => lista.filter((x) => x._id !== p._id))
      }
    } catch {}
  }

  const tarjeta = {
    background: 'var(--blanco)', border: '1px solid var(--turquesa-suave)',
    borderRadius: '14px', padding: '16px'
  }

  if (cargando) return <p style={{ marginTop: '24px' }}>Cargando tu Pausa…</p>

  return (
    <>
      <h3 style={{ color: 'var(--turquesa)', marginTop: '28px' }}>Mis publicaciones</h3>
      {misPublicaciones.length === 0 ? (
        <p style={{ marginTop: '8px' }}>Todavía no publicaste en Pausa.</p>
      ) : (
        <div style={{ display: 'grid', gap: '12px', marginTop: '12px' }}>
          {misPublicaciones.map((p) => (
            <article key={p._id} style={tarjeta}>
              <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--turquesa)' }}>
                {p.tipo} · {ESTADOS[p.estado] || p.estado}
              </p>
              <p style={{ marginTop: '6px' }}>{p.texto}</p>
              {confirmandoId === p._id ? (
                <p style={{ marginTop: '12px', fontSize: '0.9rem' }}>
                  ¿Seguro? Se borra también de Pausa y de las guardadas de otras personas.{' '}
                  <button type="button" onClick={() => eliminar(p)} style={{ color: '#B3261E', fontWeight: 700, fontSize: '0.9rem' }}>Sí, eliminar</button>
                  {' · '}
                  <button type="button" onClick={() => setConfirmandoId('')} style={{ color: 'var(--turquesa)', fontWeight: 600, fontSize: '0.9rem' }}>Cancelar</button>
                </p>
              ) : (
                <button type="button" onClick={() => setConfirmandoId(p._id)} style={{ marginTop: '12px', color: '#B3261E', fontWeight: 600, fontSize: '0.9rem' }}>
                  Eliminar
                </button>
              )}
              <p style={{ marginTop: '10px', fontSize: '0.9rem', color: 'var(--turquesa)' }}>
                ♥ Me resuena {p.meResuena} · ☆ Guardadas {p.guardadas} · ↗ Compartidos {p.compartidos}{p.tipo === 'pregunta' ? ` · 💬 Respuestas ${p.respuestas ?? 0}` : ''}
              </p>
            </article>
          ))}
        </div>
      )}

      <h3 style={{ color: 'var(--turquesa)', marginTop: '28px' }}>Guardadas</h3>
      {guardadas.length === 0 ? (
        <p style={{ marginTop: '8px' }}>Todavía no guardaste publicaciones.</p>
      ) : (
        <div style={{ display: 'grid', gap: '12px', marginTop: '12px' }}>
          {guardadas.map((p) => (
            <article key={p._id} style={tarjeta}>
              <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--turquesa)' }}>
                {p.autorNombre} · {p.tipo}
              </p>
              <p style={{ marginTop: '6px' }}>{p.texto}</p>
              <button
                type="button"
                onClick={() => quitarGuardada(p)}
                style={{ marginTop: '10px', color: 'var(--turquesa)', fontWeight: 600, fontSize: '0.9rem' }}
              >
                Quitar de guardadas
              </button>
            </article>
          ))}
        </div>
      )}
    </>
  )
}

export default function MiCamino() {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [modo, setModo] = useState('registro')
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [clave, setClave] = useState('')
  const [genero, setGenero] = useState('no-decir')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    fetch('/api/cuentas/yo')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setUsuario(datos.usuario)
      })
      .finally(() => setCargando(false))
  }, [])

  async function enviar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const ruta =
        modo === 'registro' ? '/api/cuentas/registro' : '/api/cuentas/ingreso'
      const respuesta = await fetch(ruta, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, email, clave, genero })
      })
      const datos = await respuesta.json()
      if (!datos.ok) {
        setError(datos.error)
        return
      }
      setUsuario(datos.usuario)
      window.dispatchEvent(new Event('almared-sesion'))
      setTimeout(() => window.dispatchEvent(new Event('almared-sesion')), 500)
      setClave('')
    } catch {
      setError('No se pudo conectar. Probá de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  async function salir() {
    await fetch('/api/cuentas/salir', { method: 'POST' })
    setUsuario(null)
    window.dispatchEvent(new Event('almared-sesion'))
      setTimeout(() => window.dispatchEvent(new Event('almared-sesion')), 500)
  }

  if (cargando) {
    return (
      <main style={{ flex: 1, padding: '24px 20px' }}>
        <p>Cargando…</p>
      </main>
    )
  }

  if (usuario) {
    return (
      <main style={{ flex: 1, padding: '24px 20px' }}>
        <h2 style={{ color: 'var(--turquesa)', fontSize: '1.2rem' }}>Mi camino</h2>
        <p style={{ marginTop: '12px' }}>Hola, {usuario.nombre}.</p>
        <p style={{ marginTop: '4px' }}>{usuario.email}</p>
        <MiPausa />
        <Seguimientos />
        <Mensajes />
        <MiVoz />
        <PerfilTerapeuta />
        <MisSesiones />
        {usuario.esAdmin && <Moderacion />}
        {usuario.esAdmin && <ModeracionSesiones />}
        {usuario.esAdmin && <ModeracionVoces />}
        {usuario.esAdmin && <AdminRadio />}
        <button
          onClick={salir}
          style={{
            marginTop: '20px',
            border: '1px solid var(--turquesa)',
            color: 'var(--turquesa)',
            padding: '10px 18px',
            borderRadius: '999px',
            fontWeight: 600
          }}
        >
          Salir
        </button>
      </main>
    )
  }

  return (
    <main style={{ flex: 1, padding: '24px 20px' }}>
      <h2 style={{ color: 'var(--turquesa)', fontSize: '1.2rem' }}>Mi camino</h2>
      <p style={{ marginTop: '4px' }}>
        {modo === 'registro'
          ? 'Creá tu cuenta para participar en AlmaRed.'
          : 'Ingresá con tu cuenta.'}
      </p>

      <form
        onSubmit={enviar}
        style={{ display: 'grid', gap: '12px', marginTop: '20px' }}
      >
        {modo === 'registro' && (
          <>
            <input
              style={campo}
              placeholder="Tu nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              autoComplete="name"
            />
            <select
              style={campo}
              value={genero}
              onChange={(e) => setGenero(e.target.value)}
            >
              <option value="no-decir">Prefiero no decirlo</option>
              <option value="femenino">Femenino</option>
              <option value="masculino">Masculino</option>
            </select>
          </>
        )}
        <input
          style={campo}
          type="email"
          placeholder="Tu email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
        <input
          style={campo}
          type="password"
          placeholder="Tu clave (mínimo 8 caracteres)"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          autoComplete={modo === 'registro' ? 'new-password' : 'current-password'}
        />

        {error && <p style={{ color: '#B3261E' }}>{error}</p>}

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
          {enviando
            ? 'Un momento…'
            : modo === 'registro'
              ? 'Crear cuenta'
              : 'Ingresar'}
        </button>
      </form>

      <button
        onClick={() => {
          setModo(modo === 'registro' ? 'ingreso' : 'registro')
          setError('')
        }}
        style={{ marginTop: '16px', color: 'var(--turquesa)', fontWeight: 600 }}
      >
        {modo === 'registro'
          ? 'Ya tengo cuenta, quiero ingresar'
          : 'No tengo cuenta, quiero crearla'}
      </button>
    </main>
  )
}

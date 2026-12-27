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

const campo = {
  width: '100%',
  padding: '12px',
  borderRadius: '10px',
  border: '1px solid var(--turquesa-suave)',
  fontSize: '1rem',
  fontFamily: 'inherit',
  background: 'var(--blanco)'
}

export default function Pausa() {
  const [publicaciones, setPublicaciones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [usuario, setUsuario] = useState(null)
  const [tipo, setTipo] = useState('frase')
  const [plantilla, setPlantilla] = useState('calma')
  const [texto, setTexto] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    fetch('/api/pausa')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setPublicaciones(datos.publicaciones)
      })
      .finally(() => setCargando(false))

    fetch('/api/cuentas/yo')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setUsuario(datos.usuario)
      })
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
      setMensaje('Gracias por compartir. Tu publicación quedó en revisión.')
    } catch {
      setError('No se pudo conectar. Probá de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main style={{ flex: 1, padding: '24px 20px' }}>
      <h2 style={{ color: 'var(--turquesa)', fontSize: '1.2rem' }}>Pausa</h2>
      <p style={{ marginTop: '4px' }}>Este es tu momento de pausa.</p>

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
            <option value="espiritualidad">Espiritualidad</option>
            <option value="calma">Calma</option>
            <option value="energia">Energía</option>
            <option value="naturaleza">Naturaleza</option>
            <option value="tarot">Tarot</option>
            <option value="meditacion">Meditación</option>
            <option value="reiki">Reiki</option>
            <option value="yoga">Yoga</option>
            <option value="constelaciones">Constelaciones familiares</option>
            <option value="vacia">Vacía</option>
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

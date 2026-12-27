import { useEffect, useState } from 'react'

const DISCIPLINAS = {
  reiki: 'Reiki',
  tarot: 'Tarot',
  meditacion: 'Meditación',
  yoga: 'Yoga',
  constelaciones: 'Constelaciones familiares',
  astrologia: 'Astrología',
  'registros-akashicos': 'Registros akáshicos',
  biodescodificacion: 'Biodescodificación',
  'flores-de-bach': 'Flores de Bach',
  masajes: 'Masajes',
  sonoterapia: 'Sonoterapia',
  otra: 'Otra'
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

function precioTexto(s) {
  if (s.tipoPrecio === 'a-convenir' || s.precio === null) {
    return 'Precio a convenir'
  }
  const monto = s.moneda === 'USD' ? `USD ${s.precio}` : `$${s.precio}`
  return s.tipoPrecio === 'desde' ? `Desde ${monto}` : monto
}

export default function MisSesiones() {
  const [perfil, setPerfil] = useState(undefined)
  const [sesiones, setSesiones] = useState([])
  const [abierto, setAbierto] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [disciplina, setDisciplina] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [duracionMin, setDuracionMin] = useState(60)
  const [tipoPrecio, setTipoPrecio] = useState('fijo')
  const [precio, setPrecio] = useState('')
  const [moneda, setMoneda] = useState('ARS')
  const [modalidad, setModalidad] = useState('online')
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  function cargarSesiones() {
    fetch('/api/sesiones/mias')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setSesiones(datos.sesiones)
      })
  }

  useEffect(() => {
    fetch('/api/terapeutas/mi-perfil')
      .then((r) => r.json())
      .then((datos) => {
        setPerfil(datos.ok ? datos.perfil : null)
        if (datos.ok && datos.perfil && datos.perfil.disciplinas.length > 0) {
          setDisciplina(datos.perfil.disciplinas[0])
        }
      })
    cargarSesiones()
  }, [])

  async function publicar(e) {
    e.preventDefault()
    setError('')
    setMensaje('')
    setEnviando(true)
    try {
      const respuesta = await fetch('/api/sesiones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo,
          disciplina,
          descripcion,
          duracionMin,
          tipoPrecio,
          precio: tipoPrecio === 'a-convenir' ? '' : precio,
          moneda,
          modalidad
        })
      })
      const datos = await respuesta.json()
      if (!datos.ok) {
        setError(datos.error)
        return
      }
      setMensaje('Sesión enviada. Quedó en revisión.')
      setTitulo('')
      setDescripcion('')
      setPrecio('')
      setAbierto(false)
      cargarSesiones()
    } catch {
      setError('No se pudo conectar. Probá de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  async function borrar(id) {
    await fetch(`/api/sesiones/${id}`, { method: 'DELETE' })
    cargarSesiones()
  }

  if (perfil === undefined) return null

  return (
    <section style={{ marginTop: '32px' }}>
      <h3 style={{ color: 'var(--turquesa)', fontSize: '1.05rem' }}>
        Mis sesiones
      </h3>

      {!perfil && (
        <p style={{ marginTop: '6px' }}>
          Completá tu perfil de terapeuta para publicar sesiones.
        </p>
      )}

      {perfil && sesiones.length === 0 && (
        <p style={{ marginTop: '6px' }}>Todavía no publicaste sesiones.</p>
      )}

      {sesiones.map((s) => (
        <article
          key={s.id}
          style={{
            background: 'var(--blanco)',
            border: '1px solid var(--turquesa-suave)',
            borderRadius: '14px',
            padding: '16px',
            marginTop: '12px'
          }}
        >
          <p style={{ fontWeight: 700 }}>{s.titulo}</p>
          <p style={{ marginTop: '4px', fontSize: '0.9rem' }}>
            {DISCIPLINAS[s.disciplina] || s.disciplina} · {s.duracionMin} min ·{' '}
            {precioTexto(s)}
          </p>
          <p style={{ marginTop: '4px', fontSize: '0.9rem', fontWeight: 600 }}>
            {s.estado === 'aprobado' && 'Visible en Explorar'}
            {s.estado === 'en-revision' && 'En revisión'}
            {s.estado === 'rechazado' && 'No aprobada'}
          </p>
          <button
            onClick={() => borrar(s.id)}
            style={{ marginTop: '10px', color: '#B3261E', fontWeight: 600 }}
          >
            Borrar
          </button>
        </article>
      ))}

      {perfil && (
        <button
          onClick={() => setAbierto(!abierto)}
          style={{
            marginTop: '16px',
            border: '1px solid var(--turquesa)',
            color: 'var(--turquesa)',
            padding: '9px 16px',
            borderRadius: '999px',
            fontWeight: 600
          }}
        >
          {abierto ? 'Cerrar' : 'Publicar una sesión'}
        </button>
      )}

      {mensaje && (
        <p style={{ marginTop: '12px', color: 'var(--turquesa)', fontWeight: 600 }}>
          {mensaje}
        </p>
      )}

      {abierto && perfil && (
        <form
          onSubmit={publicar}
          style={{ display: 'grid', gap: '14px', marginTop: '18px' }}
        >
          <input
            style={campo}
            placeholder="Título de la sesión"
            maxLength={80}
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />

          <select
            style={campo}
            value={disciplina}
            onChange={(e) => setDisciplina(e.target.value)}
          >
            {perfil.disciplinas.map((d) => (
              <option key={d} value={d}>
                {DISCIPLINAS[d] || d}
              </option>
            ))}
          </select>

          <textarea
            style={{ ...campo, minHeight: '110px', resize: 'vertical' }}
            placeholder="Contá en qué consiste la sesión…"
            maxLength={800}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />

          <select
            style={campo}
            value={duracionMin}
            onChange={(e) => setDuracionMin(Number(e.target.value))}
          >
            {[30, 45, 60, 90, 120].map((m) => (
              <option key={m} value={m}>
                {m} minutos
              </option>
            ))}
          </select>

          <select
            style={campo}
            value={modalidad}
            onChange={(e) => setModalidad(e.target.value)}
          >
            <option value="online">Online</option>
            <option value="presencial">Presencial</option>
            <option value="ambas">Online y presencial</option>
          </select>

          <div>
            <p style={{ fontWeight: 600, marginBottom: '8px' }}>Precio</p>
            <div style={{ display: 'grid', gap: '8px' }}>
              {[
                ['fijo', 'Precio fijo'],
                ['desde', 'Desde'],
                ['a-convenir', 'A convenir']
              ].map(([valor, nombre]) => (
                <label
                  key={valor}
                  style={{ display: 'flex', gap: '10px', alignItems: 'center' }}
                >
                  <input
                    type="radio"
                    name="tipoPrecio"
                    checked={tipoPrecio === valor}
                    onChange={() => setTipoPrecio(valor)}
                  />
                  {nombre}
                </label>
              ))}
            </div>
          </div>

          {tipoPrecio !== 'a-convenir' && (
            <div style={{ display: 'flex', gap: '10px' }}>
              <input
                style={campo}
                type="number"
                min="1"
                placeholder="Monto"
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
              />
              <select
                style={{ ...campo, width: '130px' }}
                value={moneda}
                onChange={(e) => setMoneda(e.target.value)}
              >
                <option value="ARS">Pesos</option>
                <option value="USD">Dólares</option>
              </select>
            </div>
          )}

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
            {enviando ? 'Un momento…' : 'Enviar a revisión'}
          </button>
        </form>
      )}
    </section>
  )
}

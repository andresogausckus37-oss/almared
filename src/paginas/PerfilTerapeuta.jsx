import { useEffect, useState } from 'react'

const DISCIPLINAS = [
  ['reiki', 'Reiki'],
  ['tarot', 'Tarot'],
  ['meditacion', 'Meditación'],
  ['yoga', 'Yoga'],
  ['constelaciones', 'Constelaciones familiares'],
  ['astrologia', 'Astrología'],
  ['registros-akashicos', 'Registros akáshicos'],
  ['biodescodificacion', 'Biodescodificación'],
  ['flores-de-bach', 'Flores de Bach'],
  ['masajes', 'Masajes'],
  ['sonoterapia', 'Sonoterapia'],
  ['otra', 'Otra']
]

const MEDIOS = [
  ['transferencia', 'Transferencia bancaria'],
  ['mercado-pago', '【entity-Mercado Pago¦canonical_name=Mercado Pago】'],
  ['【entity-paypal¦canonical_name=PayPal】', '【entity-PayPal¦canonical_name=PayPal】'],
  ['efectivo', 'Efectivo']
]

const campo = {
  width: '100%',
  padding: '12px',
  borderRadius: '10px',
  border: '1px solid var(--turquesa-suave)',
  fontSize: '1rem',
  fontFamily: 'inherit',
  background: 'var(--blanco)'
}

export default function PerfilTerapeuta() {
  const [abierto, setAbierto] = useState(false)
  const [estado, setEstado] = useState(null)
  const [nombrePublico, setNombrePublico] = useState('')
  const [disciplinas, setDisciplinas] = useState([])
  const [descripcion, setDescripcion] = useState('')
  const [modalidad, setModalidad] = useState('online')
  const [ciudad, setCiudad] = useState('')
  const [provincia, setProvincia] = useState('')
  const [mediosPago, setMediosPago] = useState([])
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    fetch('/api/terapeutas/mi-perfil')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok && datos.perfil) {
          const p = datos.perfil
          setEstado(p.estado)
          setNombrePublico(p.nombrePublico)
          setDisciplinas(p.disciplinas)
          setDescripcion(p.descripcion)
          setModalidad(p.modalidad)
          setCiudad(p.ciudad)
          setProvincia(p.provincia)
          setMediosPago(p.mediosPago)
        }
      })
  }, [])

  function alternar(lista, setLista, valor) {
    setLista(
      lista.includes(valor)
        ? lista.filter((v) => v !== valor)
        : [...lista, valor]
    )
  }

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setMensaje('')
    setEnviando(true)
    try {
      const respuesta = await fetch('/api/terapeutas/mi-perfil', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombrePublico,
          disciplinas,
          descripcion,
          modalidad,
          ciudad,
          provincia,
          mediosPago
        })
      })
      const datos = await respuesta.json()
      if (!datos.ok) {
        setError(datos.error)
        return
      }
      setEstado(datos.estado)
      setMensaje(
        datos.estado === 'aprobado'
          ? 'Perfil guardado.'
          : 'Perfil guardado. Quedó en revisión.'
      )
    } catch {
      setError('No se pudo conectar. Probá de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section style={{ marginTop: '32px' }}>
      <h3 style={{ color: 'var(--turquesa)', fontSize: '1.05rem' }}>
        Mi perfil de terapeuta
      </h3>
      <p style={{ marginTop: '6px' }}>
        {estado === 'aprobado' && 'Tu perfil está visible en Explorar.'}
        {estado === 'en-revision' && 'Tu perfil está en revisión.'}
        {!estado && 'Si ofrecés terapias, completá tu perfil para aparecer en Explorar.'}
      </p>

      <button
        onClick={() => setAbierto(!abierto)}
        style={{
          marginTop: '12px',
          border: '1px solid var(--turquesa)',
          color: 'var(--turquesa)',
          padding: '9px 16px',
          borderRadius: '999px',
          fontWeight: 600
        }}
      >
        {abierto ? 'Cerrar' : estado ? 'Editar perfil' : 'Completar perfil'}
      </button>

      {abierto && (
        <form
          onSubmit={guardar}
          style={{ display: 'grid', gap: '14px', marginTop: '18px' }}
        >
          <input
            style={campo}
            placeholder="Nombre público"
            value={nombrePublico}
            onChange={(e) => setNombrePublico(e.target.value)}
          />

          <div>
            <p style={{ fontWeight: 600, marginBottom: '8px' }}>Disciplinas</p>
            <div style={{ display: 'grid', gap: '8px' }}>
              {DISCIPLINAS.map(([valor, nombre]) => (
                <label key={valor} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    checked={disciplinas.includes(valor)}
                    onChange={() => alternar(disciplinas, setDisciplinas, valor)}
                  />
                  {nombre}
                </label>
              ))}
            </div>
          </div>

          <textarea
            style={{ ...campo, minHeight: '120px', resize: 'vertical' }}
            placeholder="Contá quién sos y cómo trabajás…"
            maxLength={1000}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />

          <select
            style={campo}
            value={modalidad}
            onChange={(e) => setModalidad(e.target.value)}
          >
            <option value="online">Solo online</option>
            <option value="presencial">Solo presencial</option>
            <option value="ambas">Online y presencial</option>
          </select>

          {modalidad !== 'online' && (
            <>
              <input
                style={campo}
                placeholder="Ciudad"
                value={ciudad}
                onChange={(e) => setCiudad(e.target.value)}
              />
              <input
                style={campo}
                placeholder="Provincia"
                value={provincia}
                onChange={(e) => setProvincia(e.target.value)}
              />
            </>
          )}

          <div>
            <p style={{ fontWeight: 600, marginBottom: '8px' }}>
              Medios de pago que aceptás
            </p>
            <div style={{ display: 'grid', gap: '8px' }}>
              {MEDIOS.map(([valor, nombre]) => (
                <label key={valor} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    checked={mediosPago.includes(valor)}
                    onChange={() => alternar(mediosPago, setMediosPago, valor)}
                  />
                  {nombre}
                </label>
              ))}
            </div>
          </div>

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
            {enviando ? 'Un momento…' : 'Guardar perfil'}
          </button>
        </form>
      )}
    </section>
  )
}

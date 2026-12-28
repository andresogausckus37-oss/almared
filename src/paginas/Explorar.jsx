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

const MEDIOS = {
  transferencia: 'Transferencia bancaria',
    'mercado-pago': 'Mercado' + ' Pago',
  paypal: 'Pay' + 'Pal',
  efectivo: 'Efectivo'
}

const PESTANAS = [
  ['terapeutas', 'Terapeutas'],
  ['sesiones', 'Sesiones'],
  ['cursos', 'Cursos'],
  ['talleres', 'Talleres']
]

function modalidadTexto(t) {
  if (t.modalidad === 'online') return 'Online'
  if (t.modalidad === 'presencial') return `Presencial en ${t.ciudad}, ${t.provincia}`
  return `Online y presencial en ${t.ciudad}, ${t.provincia}`
}

function precioTexto(s) {
  if (s.tipoPrecio === 'a-convenir' || s.precio === null) {
    return 'Precio a convenir'
  }
  const monto = s.moneda === 'USD' ? `USD ${s.precio}` : `$${s.precio}`
  return s.tipoPrecio === 'desde' ? `Desde ${monto}` : monto
}

function detalleTexto(s) {
  const partes = []
    if (s.tipo === 'sesion') {
    partes.push(`${s.duracionMin} min`)
    const nombresDias = {
      lunes: 'Lun', martes: 'Mar', miercoles: 'Mié', jueves: 'Jue',
      viernes: 'Vie', sabado: 'Sáb', domingo: 'Dom'
    }
    if (s.dias && s.dias.length > 0) {
      partes.push(s.dias.map((d) => nombresDias[d] || d).join(', '))
    }
    const desde = s.desde || s.horaDesde
    const hasta = s.hasta || s.horaHasta
    if (desde && hasta) partes.push(`de ${desde} a ${hasta} hs`)
  }
  if (s.tipo === 'taller') partes.push(`${s.encuentros} encuentro(s) de ${s.duracionEncuentroHoras} h`)
  if (s.tipo === 'curso') {
    partes.push(s.formato === 'grabado' ? 'Grabado, a tu ritmo' : 'En vivo')
    partes.push(`${s.duracionTotalSemanas} semana(s)`)
    if (s.formato !== 'grabado') partes.push(`${s.encuentros} encuentro(s)`)
  }
  if (s.tipoInicio === 'fecha') partes.push(`Inicia el ${s.fechaInicio}`)
  if (s.tipoInicio === 'a-confirmar') partes.push(s.mesPrevisto ? `Inicio a confirmar: ${s.mesPrevisto}` : 'Inicio a confirmar')
  if (s.cupoMax) partes.push(`Cupo máximo: ${s.cupoMax}`)
  partes.push(s.modalidad)
  partes.push(precioTexto(s))
  return partes.join(' · ')
}

function PerfilPublico({ id, volver }) {
  const [terapeuta, setTerapeuta] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`/api/terapeutas/${id}`)
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setTerapeuta(datos.terapeuta)
        else setError(datos.error)
      })
  }, [id])

  async function alternarSeguir() {
    setError('')
    const respuesta = await fetch(`/api/terapeutas/${id}/seguir`, {
      method: 'POST'
    })
    const datos = await respuesta.json()
    if (!datos.ok) {
      setError(datos.error)
      return
    }
    setTerapeuta({ ...terapeuta, siguiendo: datos.siguiendo })
  }

  return (
    <main style={{ flex: 1, padding: '24px 20px' }}>
      <button
        onClick={volver}
        style={{ color: 'var(--turquesa)', fontWeight: 600, fontSize: '1rem' }}
      >
        ← Volver a Explorar
      </button>

      {error && <p style={{ marginTop: '20px', color: '#B3261E' }}>{error}</p>}
      {!terapeuta && !error && <p style={{ marginTop: '20px' }}>Cargando…</p>}

      {terapeuta && (
        <article
          style={{
            background: 'var(--blanco)',
            border: '1px solid var(--turquesa-suave)',
            borderRadius: '14px',
            padding: '20px',
            marginTop: '20px'
          }}
        >
          {terapeuta.destacado && (
            <p
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                color: 'var(--dorado)',
                marginBottom: '6px'
              }}
            >
              Patrocinado
            </p>
          )}
          <h2 style={{ color: 'var(--turquesa)', fontSize: '1.3rem' }}>
            {terapeuta.nombrePublico}
          </h2>
          <p style={{ marginTop: '4px', fontWeight: 600 }}>
            {terapeuta.disciplinas.map((d) => DISCIPLINAS[d] || d).join(' · ')}
          </p>
          <p style={{ marginTop: '12px' }}>{terapeuta.descripcion}</p>
          <p style={{ marginTop: '14px' }}>{modalidadTexto(terapeuta)}</p>
          <p style={{ marginTop: '6px' }}>
            <strong>Medios de pago que acepta:</strong>{' '}
            {terapeuta.mediosPago.map((m) => MEDIOS[m] || m).join(' · ')}
          </p>

          {terapeuta.esPropio ? (
            <p style={{ marginTop: '18px', fontWeight: 600 }}>
              Este es tu perfil.
            </p>
          ) : (
            <button
              onClick={alternarSeguir}
              style={{
                marginTop: '18px',
                padding: '11px 22px',
                borderRadius: '999px',
                fontWeight: 600,
                fontSize: '1rem',
                background: terapeuta.siguiendo ? 'var(--blanco)' : 'var(--turquesa)',
                color: terapeuta.siguiendo ? 'var(--turquesa)' : 'var(--crema)',
                border: '1px solid var(--turquesa)'
              }}
            >
              {terapeuta.siguiendo ? 'Siguiendo' : 'Seguir'}
            </button>
          )}
        </article>
      )}
    </main>
  )
}

export default function Explorar() {
  const [pestana, setPestana] = useState('terapeutas')
  const [terapeutas, setTerapeutas] = useState([])
  const [cargando, setCargando] = useState(true)
    const [seleccionado, setSeleccionado] = useState(null)
    const [servicios, setServicios] = useState([])

  useEffect(() => {
    fetch('/api/terapeutas')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setTerapeutas(datos.terapeutas)
      })
      .finally(() => setCargando(false))
        fetch('/api/servicios')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setServicios(datos.servicios)
      })
  }, [])

    if (seleccionado) {
    return (
      <PerfilPublico id={seleccionado} volver={() => setSeleccionado(null)} />
    )
  }

  const tipoPorPestana = { sesiones: 'sesion', talleres: 'taller', cursos: 'curso' }
  const serviciosPestana = servicios.filter((s) => s.tipo === tipoPorPestana[pestana])

  return (
    <main style={{ flex: 1, padding: '24px 20px' }}>
      <h2 style={{ color: 'var(--turquesa)', fontSize: '1.2rem' }}>Explorar</h2>

      <div
        style={{
          display: 'flex',
          gap: '8px',
          marginTop: '16px',
          overflowX: 'auto',
          paddingBottom: '4px'
        }}
      >
        {PESTANAS.map(([id, nombre]) => (
          <button
            key={id}
            onClick={() => setPestana(id)}
            style={{
              padding: '8px 16px',
              borderRadius: '999px',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              background: pestana === id ? 'var(--turquesa)' : 'var(--blanco)',
              color: pestana === id ? 'var(--crema)' : 'var(--turquesa)',
              border: '1px solid var(--turquesa-suave)'
            }}
          >
            {nombre}
          </button>
        ))}
      </div>

            {pestana !== 'terapeutas' && serviciosPestana.length === 0 && (
        <p style={{ marginTop: '24px' }}>
          Todavía no hay {pestana} publicados.
        </p>
      )}

      {pestana !== 'terapeutas' && (
        <div style={{ display: 'grid', gap: '14px', marginTop: '20px' }}>
          {serviciosPestana.map((s) => (
            <article
              key={s.id}
              onClick={() => setSeleccionado(s.terapeutaId)}
              style={{
                background: 'var(--blanco)',
                border: '1px solid var(--turquesa-suave)',
                borderRadius: '14px',
                padding: '18px',
                cursor: 'pointer'
              }}
            >
              {s.destacado && (
                <p
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: 'var(--dorado)',
                    marginBottom: '6px'
                  }}
                >
                  Patrocinado
                </p>
              )}
              <h3 style={{ color: 'var(--turquesa)', fontSize: '1.05rem' }}>
                {s.titulo}
              </h3>
              <p style={{ marginTop: '4px', fontWeight: 600 }}>
                {s.terapeutaNombre} · {DISCIPLINAS[s.disciplina] || s.disciplina}
              </p>
                            <p
                style={{
                  marginTop: '8px',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden'
                }}
              >
                {s.descripcion}
              </p>
              <p style={{ marginTop: '10px', fontSize: '0.9rem' }}>
                {detalleTexto(s)}
              </p>
              
              <p
                style={{
                  marginTop: '14px',
                  color: 'var(--turquesa)',
                  fontWeight: 600
                }}
              >
                Ver perfil →
              </p>
            </article>
          ))}
        </div>
      )}

      {pestana === 'terapeutas' && cargando && (
        <p style={{ marginTop: '24px' }}>Cargando…</p>
      )}

      {pestana === 'terapeutas' && !cargando && terapeutas.length === 0 && (
        <p style={{ marginTop: '24px' }}>Todavía no hay terapeutas.</p>
      )}

            {pestana === 'terapeutas' && (
        <div style={{ display: 'grid', gap: '14px', marginTop: '20px' }}>
          {terapeutas.map((t) => (
            <article
              key={t.id}
              onClick={() => setSeleccionado(t.id)}
              style={{
                background: 'var(--blanco)',
                border: '1px solid var(--turquesa-suave)',
                borderRadius: '14px',
                padding: '18px',
                cursor: 'pointer'
              }}
            >
              {t.destacado && (
                <p
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: 'var(--dorado)',
                    marginBottom: '6px'
                  }}
                >
                  Patrocinado
                </p>
              )}
              <h3 style={{ color: 'var(--turquesa)', fontSize: '1.05rem' }}>
                {t.nombrePublico}
              </h3>
              <p style={{ marginTop: '4px', fontWeight: 600 }}>
                {t.disciplinas.map((d) => DISCIPLINAS[d] || d).join(' · ')}
              </p>
              <p style={{ marginTop: '8px' }}>{t.descripcion}</p>
              <p style={{ marginTop: '10px', fontSize: '0.9rem' }}>
                {modalidadTexto(t)}
              </p>
              <p style={{ marginTop: '4px', fontSize: '0.9rem' }}>
                <strong>Medios de pago que acepta:</strong>{' '}
                {t.mediosPago.map((m) => MEDIOS[m] || m).join(' · ')}
              </p>
                            <p
                style={{
                  marginTop: '14px',
                  color: 'var(--turquesa)',
                  fontWeight: 600
                }}
              >
                Ver perfil →
              </p>
            </article>
          ))}
        </div>
      )}
    </main>
  )
}

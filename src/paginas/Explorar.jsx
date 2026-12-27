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
  'mercado-pago': '【entity-Mercado Pago¦canonical_name=Mercado Pago】',
  【entity-paypal¦canonical_name=PayPal】: '【entity-PayPal¦canonical_name=PayPal】',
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

export default function Explorar() {
  const [pestana, setPestana] = useState('terapeutas')
  const [terapeutas, setTerapeutas] = useState([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    fetch('/api/terapeutas')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setTerapeutas(datos.terapeutas)
      })
      .finally(() => setCargando(false))
  }, [])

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

      {pestana !== 'terapeutas' && (
        <p style={{ marginTop: '24px' }}>
          Todavía no hay {pestana} publicados.
        </p>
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
              style={{
                background: 'var(--blanco)',
                border: '1px solid var(--turquesa-suave)',
                borderRadius: '14px',
                padding: '18px'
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
            </article>
          ))}
        </div>
      )}
    </main>
  )
}

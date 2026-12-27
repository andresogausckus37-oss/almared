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

function precioTexto(s) {
  if (s.tipoPrecio === 'a-convenir' || s.precio === null) {
    return 'Precio a convenir'
  }
  const monto = s.moneda === 'USD' ? `USD ${s.precio}` : `$${s.precio}`
  return s.tipoPrecio === 'desde' ? `Desde ${monto}` : monto
}

export default function ModeracionSesiones() {
  const [sesiones, setSesiones] = useState([])

  function cargar() {
    fetch('/api/admin/sesiones')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setSesiones(datos.sesiones)
      })
  }

  useEffect(cargar, [])

  async function accion(id, tipo) {
    await fetch(`/api/admin/sesiones/${id}/accion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion: tipo })
    })
    cargar()
  }

  return (
    <section style={{ marginTop: '32px' }}>
      <h3 style={{ color: 'var(--turquesa)', fontSize: '1.05rem' }}>
        Moderación de sesiones
      </h3>

      {sesiones.length === 0 && (
        <p style={{ marginTop: '6px' }}>No hay sesiones en revisión.</p>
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
            {s.terapeutaNombre} · {DISCIPLINAS[s.disciplina] || s.disciplina}
          </p>
          <p style={{ marginTop: '8px' }}>{s.descripcion}</p>
          <p style={{ marginTop: '8px', fontSize: '0.9rem' }}>
            {s.duracionMin} min · {s.modalidad} · {precioTexto(s)}
          </p>
          <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
            <button
              onClick={() => accion(s.id, 'aprobar')}
              style={{
                background: 'var(--turquesa)',
                color: 'var(--crema)',
                padding: '9px 18px',
                borderRadius: '999px',
                fontWeight: 600
              }}
            >
              Aprobar
            </button>
            <button
              onClick={() => accion(s.id, 'rechazar')}
              style={{
                border: '1px solid #B3261E',
                color: '#B3261E',
                padding: '9px 18px',
                borderRadius: '999px',
                fontWeight: 600
              }}
            >
              Rechazar
            </button>
          </div>
        </article>
      ))}
    </section>
  )
}

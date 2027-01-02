import { useEffect, useState } from 'react'
import { fechaLinda } from '../fechas.js'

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

const TIPOS = { sesion: 'Sesión', taller: 'Taller', curso: 'Curso' }

function precioTexto(s) {
  if (s.tipoPrecio === 'a-convenir' || s.precio === null) {
    return 'Precio a convenir'
  }
  const monto = s.moneda === 'USD' ? `USD ${s.precio}` : `$${s.precio}`
  return s.tipoPrecio === 'desde' ? `Desde ${monto}` : monto
}

function detalleTexto(s) {
  const partes = []
  if (s.tipo === 'sesion') partes.push(`${s.duracionMin} min`)
  if (s.tipo === 'taller') {
    partes.push(`${s.encuentros} encuentro(s) de ${s.duracionEncuentroHoras} h`)
  }
  if (s.tipo === 'curso') {
    partes.push(s.formato === 'grabado' ? 'Grabado' : 'En vivo')
    partes.push(`${s.duracionTotalSemanas} semana(s)`)
    if (s.formato !== 'grabado') partes.push(`${s.encuentros} encuentro(s)`)
  }
  if (s.tipoInicio === 'fecha') partes.push(`Inicia el ${fechaLinda(s.fechaInicio)}`)
  if (s.tipoInicio === 'a-confirmar') {
    partes.push(s.mesPrevisto ? `Inicio a confirmar: ${s.mesPrevisto}` : 'Inicio a confirmar')
  }
  if (s.cupoMax) partes.push(`Cupo máximo: ${s.cupoMax}`)
  partes.push(s.modalidad)
  partes.push(precioTexto(s))
  return partes.join(' · ')
}

export default function ModeracionSesiones() {
  const [servicios, setServicios] = useState([])

  function cargar() {
    fetch('/api/admin/servicios')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setServicios(datos.servicios)
      })
  }

  useEffect(cargar, [])

  async function accion(id, tipo, dias) {
    const respuesta = await fetch(`/api/admin/servicios/${id}/accion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion: tipo, dias })
    })
    const datos = await respuesta.json().catch(() => ({}))
    if (!datos.ok) alert(datos.error || 'El servidor no aceptó la acción')
    cargar()
  }

  return (
    <section style={{ marginTop: '32px' }}>
      <h3 style={{ color: 'var(--turquesa)', fontSize: '1.05rem' }}>
        Moderación de servicios
      </h3>

      {servicios.length === 0 && (
        <p style={{ marginTop: '6px' }}>No hay servicios en revisión.</p>
      )}

      {servicios.map((s) => (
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
            {TIPOS[s.tipo] || s.tipo} · {s.terapeutaNombre} ·{' '}
            {DISCIPLINAS[s.disciplina] || s.disciplina}
          </p>
          <p style={{ marginTop: '8px' }}>{s.descripcion}</p>
          <p style={{ marginTop: '8px', fontSize: '0.9rem' }}>
            {detalleTexto(s)}
          </p>
          {s.estado === 'aprobado' ? (
            <div style={{ marginTop: '14px' }}>
              <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                {s.destacadoHasta && new Date(s.destacadoHasta) > new Date()
                  ? `Destacado hasta el ${fechaLinda(s.destacadoHasta)}`
                  : 'Aprobado · sin destacar'}
              </p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                {[7, 14, 30].map((d) => (
                  <button key={d} onClick={() => accion(s.id, 'destacar', d)} style={{ background: '#C99A3C', color: '#fff', padding: '9px 14px', borderRadius: '999px', fontWeight: 600, border: 'none' }}>
                    Destacar {d} días
                  </button>
                ))}
                {s.destacadoHasta && new Date(s.destacadoHasta) > new Date() && (
                  <button onClick={() => accion(s.id, 'quitar-destacado')} style={{ border: '1px solid #B3261E', color: '#B3261E', padding: '9px 14px', borderRadius: '999px', fontWeight: 600, background: 'transparent' }}>
                    Quitar destacado
                  </button>
                )}
              </div>
            </div>
          ) : (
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
          )}
        </article>
      ))}
    </section>
  )
}

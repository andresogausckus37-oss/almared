import { useEffect, useState } from 'react'
import { IniciarChat } from './Mensajes.jsx'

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
  const [tipo, setTipo] = useState('sesion')
  const [encuentros, setEncuentros] = useState('')
  const [duracionEncuentroHoras, setDuracionEncuentroHoras] = useState('')
  const [duracionTotalSemanas, setDuracionTotalSemanas] = useState('')
  const [formato, setFormato] = useState('en-vivo')
  const [tipoInicio, setTipoInicio] = useState('a-confirmar')
  const [fechaInicio, setFechaInicio] = useState('')
  const [mesPrevisto, setMesPrevisto] = useState('')
  const [cupoMax, setCupoMax] = useState('')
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
  const [servicioDestacar, setServicioDestacar] = useState(null)
  const [diasDestacado, setDiasDestacado] = useState(14)
  const [avisoDestacado, setAvisoDestacado] = useState('')

  function cargarSesiones() {
    fetch('/api/servicios/mios')
      .then((r) => r.json())
      .then((datos) => {
        if (datos.ok) setSesiones(datos.servicios)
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
      const respuesta = await fetch('/api/servicios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo,
          encuentros,
          duracionEncuentroHoras,
          duracionTotalSemanas,
          formato,
          tipoInicio,
          fechaInicio,
          mesPrevisto,
          cupoMax,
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
      setMensaje('Servicio enviado. Quedó en revisión.')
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
    await fetch(`/api/servicios/${id}`, { method: 'DELETE' })
    cargarSesiones()
  }

  const SECCION_DE = { sesion: 'Sesiones', taller: 'Talleres', curso: 'Cursos' }
  const TIPO_DE = { sesion: 'sesión', taller: 'taller', curso: 'curso' }

  if (perfil === undefined) return null

  return (
    <section style={{ marginTop: '32px' }}>
      <h3 style={{ color: 'var(--turquesa)', fontSize: '1.05rem' }}>
        Mis servicios
      </h3>

      {!perfil && (
        <p style={{ marginTop: '6px' }}>
          Completá tu perfil de terapeuta para publicar servicios.
        </p>
      )}

      {perfil && sesiones.length === 0 && (
        <p style={{ marginTop: '6px' }}>Todavía no publicaste servicios.</p>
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
            {s.tipo === 'sesion' ? 'Sesión' : s.tipo === 'taller' ? 'Taller' : 'Curso'} · {DISCIPLINAS[s.disciplina] || s.disciplina} · {s.tipo === 'sesion' ? `${s.duracionMin} min` : s.tipo === 'taller' ? `${s.encuentros} encuentro(s)` : `${s.duracionTotalSemanas} semana(s)`} ·{' '}
            {precioTexto(s)}
          </p>
          <p style={{ marginTop: '4px', fontSize: '0.9rem', fontWeight: 600 }}>
            {s.estado === 'aprobado' && 'Visible en Explorar'}
            {s.estado === 'en-revision' && 'En revisión'}
            {s.estado === 'rechazado' && 'No aprobada'}
            {s.destacadoHasta && new Date(s.destacadoHasta) > new Date() && (
              <span style={{ color: '#C99A3C' }}>
                {' '}· Destacado hasta el {new Date(s.destacadoHasta).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })}
              </span>
            )}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '12px' }}>
            {s.estado === 'aprobado' ? (
              <button
                type="button"
                onClick={() => { setServicioDestacar(s); setDiasDestacado(14); setAvisoDestacado('') }}
                style={{ border: '1px solid #C99A3C', color: '#9A7422', background: '#FBF3DF', padding: '8px 14px', borderRadius: '999px', fontWeight: 700, fontSize: '0.9rem', fontFamily: 'inherit', cursor: 'pointer' }}
              >
                {s.destacadoHasta && new Date(s.destacadoHasta) > new Date() ? 'Extender destacado' : 'Destacar en Explorar'}
              </button>
            ) : <span />}
            <button
              onClick={() => borrar(s.id)}
              style={{ color: '#B3261E', fontWeight: 600 }}
            >
              Borrar
            </button>
          </div>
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
          {abierto ? 'Cerrar' : 'Publicar un servicio'}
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
          <select style={campo} value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="sesion">Sesión</option>
            <option value="taller">Taller</option>
            <option value="curso">Curso</option>
          </select>

          <input
            style={campo}
            placeholder="Título"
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
            placeholder="Contá en qué consiste…"
            maxLength={800}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />

          {tipo === 'sesion' && (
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
          )}

          {tipo !== 'sesion' && (
            <>
              {tipo === 'curso' && (
                <select style={campo} value={formato} onChange={(e) => setFormato(e.target.value)}>
                  <option value="en-vivo">En vivo</option>
                  <option value="grabado">Grabado, a tu ritmo</option>
                </select>
              )}
              {(tipo === 'taller' || formato === 'en-vivo') && (
                <input style={campo} type="number" min="1" placeholder="Cantidad de encuentros" value={encuentros} onChange={(e) => setEncuentros(e.target.value)} />
              )}
              {tipo === 'taller' && (
                <input style={campo} type="number" min="0.5" step="0.5" placeholder="Horas por encuentro" value={duracionEncuentroHoras} onChange={(e) => setDuracionEncuentroHoras(e.target.value)} />
              )}
              {tipo === 'curso' && (
                <input style={campo} type="number" min="1" placeholder="Duración total en semanas" value={duracionTotalSemanas} onChange={(e) => setDuracionTotalSemanas(e.target.value)} />
              )}
              {(tipo === 'taller' || formato === 'en-vivo') && (
                <>
                  <select style={campo} value={tipoInicio} onChange={(e) => setTipoInicio(e.target.value)}>
                    <option value="a-confirmar">Inicio a confirmar</option>
                    <option value="fecha">Fecha de inicio definida</option>
                  </select>
                  {tipoInicio === 'fecha' ? (
                    <input style={campo} type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
                  ) : (
                    <input style={campo} placeholder="Mes previsto, ej: marzo 2027" maxLength={40} value={mesPrevisto} onChange={(e) => setMesPrevisto(e.target.value)} />
                  )}
                  <input style={campo} type="number" min="1" placeholder="Cupo máximo (opcional)" value={cupoMax} onChange={(e) => setCupoMax(e.target.value)} />
                </>
              )}
            </>
          )}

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

      {servicioDestacar && (
        <div onClick={() => setServicioDestacar(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(11,85,96,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 60 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative', width: '100%', maxWidth: '480px', background: 'var(--crema)', borderRadius: '16px', padding: '22px' }}>
            <button type="button" onClick={() => setServicioDestacar(null)} aria-label="Cerrar" style={{ position: 'absolute', top: '10px', right: '10px', width: '36px', height: '36px', borderRadius: '999px', border: 'none', background: 'rgba(11,85,96,0.1)', color: 'var(--turquesa)', fontSize: '1.1rem', fontWeight: 700, cursor: 'pointer' }}>×</button>
            <h3 style={{ color: 'var(--turquesa)', fontSize: '1.1rem', paddingRight: '36px' }}>
              Destacar “{servicioDestacar.titulo}”
            </h3>
            <p style={{ marginTop: '10px' }}>
                Tu {TIPO_DE[servicioDestacar.tipo]} aparece en la sección <strong>{SECCION_DE[servicioDestacar.tipo]} Destacados</strong> de Explorar, separada de la lista común y antes que el resto, con la marca Destacado.
            </p>
            <p style={{ marginTop: '16px', fontWeight: 600 }}>¿Por cuánto tiempo?</p>
            <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
              {[7, 14, 30].map((dias) => (
                <button
                  key={dias}
                  type="button"
                  onClick={() => setDiasDestacado(dias)}
                  style={{
                    flex: 1, padding: '10px', borderRadius: '999px', fontFamily: 'inherit', fontWeight: 700, cursor: 'pointer',
                    border: diasDestacado === dias ? '2px solid #C99A3C' : '1px solid var(--turquesa-suave)',
                    background: diasDestacado === dias ? '#FBF3DF' : 'var(--blanco)',
                    color: diasDestacado === dias ? '#9A7422' : 'var(--turquesa)'
                  }}
                >
                  {dias} días
                </button>
              ))}
            </div>
            <p style={{ marginTop: '10px', fontSize: '0.9rem', opacity: 0.85 }}>
              Cuanto más tiempo lo destacás, menor es el valor por día. El valor se arregla por chat.
            </p>
            <p style={{ marginTop: '14px', fontSize: '0.9rem', background: 'var(--blanco)', borderRadius: '12px', padding: '12px' }}>
  “Hola, quiero destacar mi {TIPO_DE[servicioDestacar.tipo]} “{servicioDestacar.titulo}” en {SECCION_DE[servicioDestacar.tipo]} Destacados por {diasDestacado} días.”
</p>
            {avisoDestacado && <p style={{ marginTop: '12px', color: 'var(--turquesa)', fontWeight: 600 }}>{avisoDestacado}</p>}
            <div style={{ marginTop: '16px' }}>
              <IniciarChat
                destino="almared"
                etiqueta="Quiero destacarlo"
                titulo="Destacar en Explorar"
                textoInicial={`Hola, quiero destacar mi ${TIPO_DE[servicioDestacar.tipo]} "${servicioDestacar.titulo}" en ${SECCION_DE[servicioDestacar.tipo]} Destacados por ${diasDestacado} días.`}
                estiloBoton={{ width: '100%', background: '#C99A3C', color: '#fff', padding: '13px', borderRadius: '999px', fontWeight: 700, fontSize: '1rem', border: 'none', fontFamily: 'inherit', cursor: 'pointer' }}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

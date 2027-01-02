import { useEffect, useState } from 'react'

function duracionLinda(segundos) {
  const m = Math.floor(segundos / 60)
  const s = Math.round(segundos % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function AdminRadio() {
  const [pistas, setPistas] = useState(null)
  const [totalMeGusta, setTotalMeGusta] = useState(0)
  const [archivo, setArchivo] = useState(null)
  const [titulo, setTitulo] = useState('')
  const [fuente, setFuente] = useState('')
  const [duracion, setDuracion] = useState(0)
  const [error, setError] = useState('')
  const [subiendo, setSubiendo] = useState(false)

  async function cargar() {
    const d = await (await fetch('/api/admin/radio')).json().catch(() => ({}))
    if (d.ok) { setPistas(d.pistas); setTotalMeGusta(d.totalMeGusta) }
  }

  useEffect(() => { cargar() }, [])

  function elegirArchivo(e) {
    const f = e.target.files[0]
    setError('')
    if (!f) return
    setArchivo(f)
    if (!titulo) setTitulo(f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '))
    const audio = new Audio(URL.createObjectURL(f))
    audio.addEventListener('loadedmetadata', () => setDuracion(audio.duration))
    audio.addEventListener('error', () => setError('No se pudo leer ese archivo de audio'))
  }

  async function subir() {
    setError(''); setSubiendo(true)
    const formulario = new FormData()
    formulario.append('archivo', archivo)
    formulario.append('titulo', titulo)
    formulario.append('fuente', fuente)
    formulario.append('duracion', String(duracion))
    const r = await fetch('/api/admin/radio', { method: 'POST', body: formulario })
    const d = await r.json().catch(() => ({}))
    setSubiendo(false)
    if (!d.ok) { setError(d.error || 'No se pudo subir'); return }
    setArchivo(null); setTitulo(''); setFuente(''); setDuracion(0)
    cargar()
  }

  async function quitar(id, nombre) {
    if (!window.confirm(`¿Quitar "${nombre}" de la radio?`)) return
    await fetch(`/api/admin/radio/${id}/eliminar`, { method: 'POST' })
    cargar()
  }

  async function mover(indice, direccion) {
    const copia = [...pistas]
    const destino = indice + direccion
    if (destino < 0 || destino >= copia.length) return
    const [movida] = copia.splice(indice, 1)
    copia.splice(destino, 0, movida)
    setPistas(copia)
    await fetch('/api/admin/radio/orden', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: copia.map((x) => x.id) })
    })
  }

  const estiloInput = { width: '100%', boxSizing: 'border-box', marginTop: '10px', padding: '12px', borderRadius: '10px', border: '1px solid var(--turquesa-suave)', fontSize: '1rem', fontFamily: 'inherit' }

  return (
    <section>
      <h3 style={{ color: 'var(--turquesa)', marginTop: '28px' }}>Radio AlmaRed</h3>
      <p style={{ marginTop: '8px' }}>
        ❤️ A <strong>{totalMeGusta}</strong> {totalMeGusta === 1 ? 'persona le gusta' : 'personas les gusta'} la radio.
      </p>
      {!pistas && <p style={{ marginTop: '12px' }}>Cargando…</p>}
      {pistas && pistas.length === 0 && <p style={{ marginTop: '12px' }}>Todavía no hay pistas cargadas.</p>}
      <div style={{ display: 'grid', gap: '10px', marginTop: '14px' }}>
        {(pistas || []).map((x, indice) => (
          <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'var(--blanco)', border: '1px solid var(--turquesa-suave)', borderRadius: '12px', padding: '12px' }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontWeight: 600 }}>{x.titulo}</span>
              <span style={{ display: 'block', fontSize: '0.85rem', opacity: 0.85 }}>
                {duracionLinda(x.duracion)}{x.fuente ? ` · ${x.fuente}` : ''}
              </span>
            </span>
            <span style={{ display: 'grid', gap: '4px' }}>
              <button onClick={() => mover(indice, -1)} aria-label="Subir" style={{ border: '1px solid var(--turquesa-suave)', background: 'transparent', borderRadius: '8px', padding: '2px 10px', cursor: 'pointer' }}>↑</button>
              <button onClick={() => mover(indice, 1)} aria-label="Bajar" style={{ border: '1px solid var(--turquesa-suave)', background: 'transparent', borderRadius: '8px', padding: '2px 10px', cursor: 'pointer' }}>↓</button>
            </span>
            <button onClick={() => quitar(x.id, x.titulo)} style={{ border: '1px solid #B3261E', color: '#B3261E', padding: '8px 14px', borderRadius: '999px', fontWeight: 600, background: 'transparent' }}>
              Quitar
            </button>
          </div>
        ))}
      </div>

      <p style={{ marginTop: '18px', fontWeight: 600 }}>Agregar pista</p>
      <input type="file" accept="audio/*" onChange={elegirArchivo} style={{ marginTop: '10px', fontSize: '1rem' }} />
      {archivo && (
        <>
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Título que se ve en el reproductor" style={estiloInput} />
          <input value={fuente} onChange={(e) => setFuente(e.target.value)} placeholder="Fuente y licencia (solo lo ves vos)" style={estiloInput} />
          <p style={{ marginTop: '8px', fontSize: '0.9rem' }}>
            {duracion ? `Duración: ${duracionLinda(duracion)}` : 'Leyendo duración…'}
          </p>
        </>
      )}
      {error && <p style={{ marginTop: '10px', color: '#B3261E' }}>{error}</p>}
      <button
        onClick={subir}
        disabled={subiendo || !archivo || !titulo.trim() || !duracion}
        style={{ marginTop: '14px', padding: '12px 24px', borderRadius: '999px', fontWeight: 600, fontSize: '1rem', background: 'var(--turquesa)', color: 'var(--crema)', border: 'none', opacity: archivo && duracion ? 1 : 0.5 }}
      >
        {subiendo ? 'Subiendo…' : 'Subir pista'}
      </button>
    </section>
  )
}

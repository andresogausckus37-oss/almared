import { useEffect, useRef, useState } from 'react'

export default function Radio() {
  const [datos, setDatos] = useState(null)
  const [sonando, setSonando] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [volumen, setVolumen] = useState(0.8)
  const [meGusta, setMeGusta] = useState(false)
  const audioRef = useRef(null)
  const desfaseRef = useRef(0)
  const esperaRef = useRef(null)

  async function cargar() {
    const d = await (await fetch('/api/radio')).json().catch(() => ({}))
    if (!d.ok) return null
    desfaseRef.current = d.ahora - Date.now()
    setDatos(d)
    setMeGusta(d.meGusta)
    return d
  }

  useEffect(() => {
    cargar()
    function pausarPorVideo() {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause()
        setSonando(false)
      }
    }
    window.addEventListener('almared-video', pausarPorVideo)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && audioRef.current && !audioRef.current.paused) {
        window.dispatchEvent(new Event('almared-resincronizar'))
      }
    })
    return () => window.removeEventListener('almared-video', pausarPorVideo)
  }, [])

  function pistaActual(pistas) {
    const PAUSA = 10
    const total = pistas.reduce((suma, x) => suma + x.duracion + PAUSA, 0)
    let posicion = ((Date.now() + desfaseRef.current) / 1000) % total
    for (let i = 0; i < pistas.length; i++) {
      const pista = pistas[i]
      if (posicion < pista.duracion) return { pista, posicion }
      posicion -= pista.duracion
      if (posicion < PAUSA) return { pista: pistas[(i + 1) % pistas.length], posicion: 0, espera: PAUSA - posicion }
      posicion -= PAUSA
    }
    return { pista: pistas[0], posicion: 0 }
  }

  async function reproducir() {
    const d = datos && datos.pistas.length ? datos : await cargar()
    if (!d || !d.pistas.length) return
    const { pista, posicion, espera } = pistaActual(d.pistas)
    if (espera) {
      setTitulo(pista.titulo)
      setSonando(true)
      clearTimeout(esperaRef.current)
      esperaRef.current = setTimeout(reproducir, espera * 1000)
      return
    }
    const audio = audioRef.current
    setTitulo(pista.titulo)
    if (!audio.src.endsWith(pista.url)) { audio.src = pista.url; audio.load() }
    const arrancar = () => {
      audio.currentTime = posicion
      audio.volume = volumen
      audio.play().then(() => setSonando(true)).catch((e) => alert('No se pudo reproducir: ' + e.message))
    }
    if (audio.readyState >= 1) arrancar()
    else audio.addEventListener('loadedmetadata', arrancar, { once: true })
  }

  function resincronizar() {
    if (!datos || !datos.pistas.length || !audioRef.current) return
    const { pista, posicion, espera } = pistaActual(datos.pistas)
    const audio = audioRef.current
    if (espera) { audio.pause(); reproducir(); return }
    if (!audio.src.endsWith(pista.url)) { reproducir(); return }
    if (Math.abs(audio.currentTime - posicion) > 3) {
      audio.currentTime = posicion
      setTitulo(pista.titulo)
    }
  }

  function pausar() {
    clearTimeout(esperaRef.current)
    audioRef.current.pause()
    setSonando(false)
  }

  async function corazon() {
    const r = await fetch('/api/radio/me-gusta', { method: 'POST' })
    const d = await r.json().catch(() => ({}))
    if (!d.ok) { alert(d.error || 'Necesitás una cuenta'); return }
    setMeGusta(d.meGusta)
  }

  if (!datos || !datos.pistas.length) return null
  const tituloActual = titulo || pistaActual(datos.pistas).pista.titulo

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'var(--turquesa)', color: 'var(--crema)', padding: '8px 14px' }}>
      <audio ref={audioRef} onEnded={reproducir} onPlay={resincronizar} preload="none" />
      <button
        onClick={sonando ? pausar : reproducir}
        aria-label={sonando ? 'Pausar radio' : 'Escuchar radio'}
        style={{ width: '38px', height: '38px', borderRadius: '999px', border: 'none', background: 'var(--crema)', color: 'var(--turquesa)', fontSize: '1rem', flexShrink: 0, cursor: 'pointer' }}
      >
        {sonando ? '❚❚' : '▶'}
      </button>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: '0.75rem', opacity: 0.85 }}>Radio AlmaRed</span>
        <span style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {tituloActual}
        </span>
      </span>
      <span aria-hidden="true">🔊</span>
      <input
        type="range" min="0" max="1" step="0.05" value={volumen}
        onChange={(e) => { setVolumen(Number(e.target.value)); if (audioRef.current) audioRef.current.volume = Number(e.target.value) }}
        aria-label="Volumen"
        style={{ width: '70px', accentColor: '#C99A3C' }}
      />
      <button
        onClick={corazon}
        aria-label="Me gusta la radio"
        style={{ border: 'none', background: 'none', fontSize: '1.3rem', cursor: 'pointer', padding: '4px', filter: meGusta ? 'none' : 'grayscale(1) opacity(0.6)' }}
      >
        ❤️
      </button>
    </div>
  )
}

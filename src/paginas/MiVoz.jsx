import { useEffect, useState } from 'react'

export function idDeYouTube(enlace) {
  const m = (enlace || '').match(/(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/)
  return m ? { videoId: m[1], esShort: enlace.includes('/shorts/') } : null
}

export function VideoVoz({ videoId, esShort }) {
  const [reproduciendo, setReproduciendo] = useState(false)
  const estilo = esShort
    ? { width: 'min(100%, 300px)', aspectRatio: '9 / 16', margin: '0 auto' }
    : { width: '100%', aspectRatio: '16 / 9' }
  if (reproduciendo) {
    return (
      <div style={estilo}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
          title="Video de presentación"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          style={{ width: '100%', height: '100%', border: 'none', borderRadius: '12px' }}
        />
      </div>
    )
  }
  return (
    <button
      onClick={() => { window.dispatchEvent(new Event('almared-video')); setReproduciendo(true) }}
      style={{ ...estilo, display: 'block', position: 'relative', padding: 0, border: 'none', background: 'none', cursor: 'pointer' }}
      aria-label="Reproducir video"
    >
      <img
        src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
        alt=""
        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '12px', display: 'block' }}
      />
      <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ width: '64px', height: '64px', borderRadius: '999px', background: 'rgba(11,85,96,0.9)', color: '#FFF7EA', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem' }}>▶</span>
      </span>
    </button>
  )
}

export default function MiVoz() {
  const [visible, setVisible] = useState(false)
  const [voz, setVoz] = useState(undefined)
  const [enlace, setEnlace] = useState('')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function cargar() {
    const yo = await (await fetch('/api/cuentas/yo')).json().catch(() => ({}))
    if (!yo.ok || !(yo.usuario?.esTerapeuta || yo.usuario?.esAdmin)) { setVisible(false); return }
    setVisible(true)
    const d = await (await fetch('/api/terapeutas/mi-voz')).json().catch(() => ({}))
    setVoz(d.ok ? d.voz : null)
  }

  useEffect(() => { cargar() }, [])

  async function enviar() {
    setError(''); setAviso(''); setEnviando(true)
    const r = await fetch('/api/terapeutas/mi-voz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enlace })
    })
    const d = await r.json().catch(() => ({}))
    setEnviando(false)
    if (!d.ok) { setError(d.error || 'No se pudo enviar'); return }
    setEnlace('')
    setAviso(d.estado === 'aprobada' ? 'Tu Voz ya está publicada en Voces.' : 'Tu Voz quedó en revisión. Te avisamos cuando esté publicada.')
    cargar()
  }

  if (!visible) return null
  const vistaPrevia = idDeYouTube(enlace)

  return (
    <section>
      <h3 style={{ color: 'var(--turquesa)', marginTop: '28px' }}>Mi Voz</h3>
      <p style={{ marginTop: '8px' }}>
        Tu presentación en video para la sección Voces. Grabá un video corto, de <strong>1 a 2 minutos</strong>,
        respondiendo estas tres preguntas, unos 30 segundos por cada una:
      </p>
      <ol style={{ marginTop: '10px', paddingLeft: '22px', display: 'grid', gap: '6px' }}>
        <li><strong>¿Quién sos?</strong> Tu nombre, tu especialidad y algo humano de tu camino.</li>
        <li><strong>¿Qué hacés?</strong> Con qué trabajás y cómo es una sesión con vos, sin tecnicismos.</li>
        <li><strong>¿Cómo podés ayudarme?</strong> Para quién es tu trabajo y en qué momento de la vida sirve.</li>
      </ol>
      <p style={{ marginTop: '10px' }}>
        Subilo a YouTube, en formato horizontal si podés, y pegá acá el enlace. También sirve un enlace de Short.
      </p>

      {voz === undefined && <p style={{ marginTop: '14px' }}>Cargando…</p>}
      {voz === null && <p style={{ marginTop: '14px' }}>Primero completá tu perfil de terapeuta para poder publicar tu Voz.</p>}

      {voz && voz.estado === 'en-revision' && (
        <p style={{ marginTop: '14px', fontWeight: 600 }}>Tu video está en revisión.</p>
      )}
      {voz && voz.estado === 'rechazada' && (
        <p style={{ marginTop: '14px', color: '#B3261E' }}>Tu video no fue aprobado. Revisá que responda las tres preguntas y dure entre 1 y 2 minutos, y volvé a enviarlo.</p>
      )}
      {voz && voz.videoId && (
        <div style={{ marginTop: '14px' }}>
          <p style={{ fontWeight: 600, marginBottom: '10px' }}>Tu Voz publicada:</p>
          <VideoVoz videoId={voz.videoId} esShort={voz.esShort} />
        </div>
      )}

      <input
        value={enlace}
        onChange={(e) => setEnlace(e.target.value)}
        placeholder="Pegá el enlace de YouTube"
        style={{ width: '100%', boxSizing: 'border-box', marginTop: '16px', padding: '12px', borderRadius: '10px', border: '1px solid var(--turquesa-suave)', fontSize: '1rem', fontFamily: 'inherit' }}
      />
      {enlace && !vistaPrevia && <p style={{ marginTop: '8px', color: '#B3261E' }}>Ese enlace no parece de YouTube.</p>}
      {vistaPrevia && (
        <div style={{ marginTop: '14px' }}>
          <p style={{ fontWeight: 600, marginBottom: '10px' }}>Así se va a ver:</p>
          <VideoVoz videoId={vistaPrevia.videoId} esShort={vistaPrevia.esShort} />
        </div>
      )}
      {error && <p style={{ marginTop: '10px', color: '#B3261E' }}>{error}</p>}
      {aviso && <p style={{ marginTop: '10px', fontWeight: 600 }}>{aviso}</p>}
      <button
        onClick={enviar}
        disabled={enviando || !vistaPrevia}
        style={{ marginTop: '14px', padding: '12px 24px', borderRadius: '999px', fontWeight: 600, fontSize: '1rem', background: 'var(--turquesa)', color: 'var(--crema)', border: 'none', opacity: vistaPrevia ? 1 : 0.5 }}
      >
        {enviando ? 'Enviando…' : voz && voz.videoId ? 'Enviar video nuevo' : 'Enviar mi Voz'}
      </button>
    </section>
  )
}

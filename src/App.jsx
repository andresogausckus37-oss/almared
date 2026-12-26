export default function App() {
  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <header
        style={{
          background: 'var(--turquesa)',
          color: 'var(--crema)',
          padding: '20px 20px 28px',
          borderBottomLeftRadius: '50% 24px',
          borderBottomRightRadius: '50% 24px'
        }}
      >
        <h1 style={{ fontSize: '1.4rem', fontWeight: 700 }}>AlmaRed</h1>
        <p style={{ opacity: 0.9, fontSize: '0.95rem' }}>
          Un espacio para volver a mirarte
        </p>
      </header>

      <main style={{ flex: 1, padding: '24px 20px' }}>
        <p style={{ color: 'var(--turquesa)', fontWeight: 600 }}>
          Este es tu momento de pausa
        </p>
        <p style={{ marginTop: '8px' }}>
          Estamos preparando este espacio.
        </p>
      </main>

      <nav
        style={{
          display: 'flex',
          justifyContent: 'space-around',
          background: 'var(--blanco)',
          borderTop: '1px solid var(--turquesa-suave)',
          padding: '12px 8px calc(12px + env(safe-area-inset-bottom))',
          fontSize: '0.85rem',
          fontWeight: 600,
          color: 'var(--turquesa)'
        }}
      >
        <span>Pausa</span>
        <span>Explorar</span>
        <span>Voces</span>
        <span>Mi camino</span>
      </nav>
    </div>
  )
}

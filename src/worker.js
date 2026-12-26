export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname === '/api/salud') {
      return Response.json({
        ok: true,
        servicio: 'almared',
        hora: new Date().toISOString()
      })
    }

    if (url.pathname.startsWith('/api/')) {
      return Response.json(
        { ok: false, error: 'Ruta no encontrada' },
        { status: 404 }
      )
    }

    return env.ASSETS.fetch(request)
  }
}

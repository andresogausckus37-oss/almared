import { conBase } from './servidor/db.js'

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

    if (url.pathname === '/api/salud-db') {
      const cliente = new MongoClient(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5000
      })
      try {
        await cliente.connect()
        await cliente.db('almared').command({ ping: 1 })
        return Response.json({ ok: true, base: 'almared' })
      } catch (error) {
        return Response.json(
          { ok: false, error: error.message },
          { status: 500 }
        )
      } finally {
        await cliente.close()
      }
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

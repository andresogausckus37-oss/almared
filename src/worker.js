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
      try {
        await conBase(env, (db) => db.command({ ping: 1 }))
        return Response.json({ ok: true, base: 'almared' })
      } catch (error) {
        return Response.json(
          { ok: false, error: error.message },
          { status: 500 }
        )
      }
    }

        if (url.pathname === '/api/pausa' && request.method === 'GET') {
      try {
        const publicaciones = await conBase(env, (db) =>
          db
            .collection('publicacionesPausa')
            .find({ estado: 'aprobada' })
            .sort({ creadoEn: -1 })
            .limit(50)
            .toArray()
        )
        return Response.json({
          ok: true,
          publicaciones: publicaciones.map((p) => ({
            ...p,
            _id: p._id.toString()
          }))
        })
      } catch (error) {
        return Response.json(
          { ok: false, error: error.message },
          { status: 500 }
        )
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

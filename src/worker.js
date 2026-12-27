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

        // TEMPORAL: crear publicación de prueba, sin cuenta ni moderación.
    // Se reemplaza cuando exista el registro de usuarios.
    if (url.pathname === '/api/pausa' && request.method === 'POST') {
      try {
        const datos = await request.json()
        const tipos = ['frase', 'reflexion', 'practica', 'tip', 'pregunta']
        const plantillas = [
          'espiritualidad', 'calma', 'energia', 'naturaleza', 'tarot',
          'meditacion', 'reiki', 'yoga', 'constelaciones', 'vacia'
        ]

        if (!tipos.includes(datos.tipo)) {
          return Response.json({ ok: false, error: 'Tipo no válido' }, { status: 400 })
        }
        if (!plantillas.includes(datos.plantilla)) {
          return Response.json({ ok: false, error: 'Plantilla no válida' }, { status: 400 })
        }
        const texto = (datos.texto || '').trim()
        if (!texto || texto.length > 500) {
          return Response.json(
            { ok: false, error: 'El texto debe tener entre 1 y 500 caracteres' },
            { status: 400 }
          )
        }

        const publicacion = {
          autorId: null,
          autorNombre: 'AlmaRed',
          tipo: datos.tipo,
          plantilla: datos.plantilla,
          texto,
          estado: 'aprobada',
          fecha: new Date().toISOString().slice(0, 10),
          creadoEn: new Date()
        }

        await conBase(env, (db) =>
          db.collection('publicacionesPausa').insertOne(publicacion)
        )

        return Response.json({ ok: true })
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

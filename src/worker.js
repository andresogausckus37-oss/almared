import { ObjectId } from 'mongodb'
import { conBase } from './servidor/db.js'
import {
  cifrarClave,
  claveCorrecta,
  nuevoToken,
  huellaToken,
  tokenDePedido,
  cookieSesion,
  cookieSalir
} from './servidor/cuentas.js'

async function iniciarSesion(db, usuarioId) {
  const token = nuevoToken()
  await db.collection('sesionesIngreso').insertOne({
    usuarioId,
    tokenHuella: await huellaToken(token),
    creadoEn: new Date(),
    expiraEn: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  })
  return token
}

function usuarioPublico(u, env) {
  return {
    id: u._id.toString(),
    nombre: u.nombre,
    email: u.email,
    genero: u.genero,
    esTerapeuta: u.esTerapeuta,
    esAdmin: Boolean(env && env.ADMIN_EMAIL && u.email === env.ADMIN_EMAIL)
  }
}

async function usuarioDePedido(db, request) {
  const token = tokenDePedido(request)
  if (!token) return null
  const sesion = await db.collection('sesionesIngreso').findOne({
    tokenHuella: await huellaToken(token),
    expiraEn: { $gt: new Date() }
  })
  if (!sesion) return null
  return db.collection('usuarios').findOne({ _id: new ObjectId(sesion.usuarioId) })
}

async function notificar(db, { destinoId, tipo, actor, publicacionId, respuestaId, texto, actorTerapeutaId, conversacionId }) {
  if (!destinoId) return
  if (actor && destinoId.toString() === actor._id.toString()) return
  await db.collection('notificaciones').insertOne({
    destinoId,
    tipo,
    actorId: actor ? actor._id : null,
    actorNombre: actor ? actor.nombre : 'AlmaRed',
    actorTerapeutaId: actorTerapeutaId || null,
    publicacionId: publicacionId || null,
    respuestaId: respuestaId || null,
    conversacionId: conversacionId || null,
    texto: texto ? texto.slice(0, 80) : '',
    leida: false,
    creadoEn: new Date()
  })
}

function fechaArgentina() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires'
  }).format(new Date())
}


function enHorarioAlmaRed() {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires',
    weekday: 'short', hour: 'numeric', hour12: false
  }).formatToParts(new Date())
  const dia = partes.find((x) => x.type === 'weekday').value
  const hora = Number(partes.find((x) => x.type === 'hour').value) % 24
  return dia !== 'Sun' && hora >= 9 && hora < 18
}

function contactoExterno(texto) {
  return /wa\.me|whatsapp|instagram\.com|t\.me\/|@[a-z0-9._]{3,}/i.test(texto)
}

async function identidadChat(db, usuario, env) {
  if (usuario.email === env.ADMIN_EMAIL) {
    return { nombre: 'AlmaRed', fotoUrl: null, esAlmaRed: true }
  }
  const perfil = await db.collection('terapeutas').findOne({ usuarioId: usuario._id })
  if (perfil) return { nombre: perfil.nombrePublico, fotoUrl: perfil.fotoUrl || null, esAlmaRed: false }
  return { nombre: usuario.nombre, fotoUrl: null, esAlmaRed: false }
}

async function enviarMensajeChat(db, env, conversacion, autor, texto) {
  const otroId = conversacion.participantes.find(
    (id) => id.toString() !== autor._id.toString()
  )
  await db.collection('mensajesChat').insertOne({
    conversacionId: conversacion._id,
    autorId: autor._id,
    texto,
    automatico: false,
    creadoEn: new Date()
  })
  await db.collection('conversaciones').updateOne(
    { _id: conversacion._id },
    {
      $set: { ultimoTexto: texto.slice(0, 120), ultimoMensajeEn: new Date() },
      $inc: { ['noLeidos.' + otroId.toString()]: 1 }
    }
  )
  const actor = autor.email === env.ADMIN_EMAIL
    ? { ...autor, nombre: 'AlmaRed' }
    : autor
  await notificar(db, { destinoId: otroId, tipo: 'mensaje', actor, texto, conversacionId: conversacion._id })

  const esAdmin = autor.email === env.ADMIN_EMAIL
  if (
    conversacion.tipo === 'almared' && !esAdmin && !enHorarioAlmaRed() &&
    conversacion.ultimoAutomaticoFecha !== fechaArgentina()
  ) {
    const textoAutomatico = 'Gracias por escribirnos. Nuestro horario de atención es de lunes a sábado de 9 a 18 (hora Argentina). Te respondemos en cuanto volvamos.'
    await db.collection('mensajesChat').insertOne({
      conversacionId: conversacion._id,
      autorId: otroId,
      texto: textoAutomatico,
      automatico: true,
      creadoEn: new Date()
    })
    await db.collection('conversaciones').updateOne(
      { _id: conversacion._id },
      { $set: {
        ultimoTexto: textoAutomatico.slice(0, 120),
        ultimoMensajeEn: new Date(),
        ultimoAutomaticoFecha: fechaArgentina()
      } }
    )
  }
}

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
        const datos = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          const publicaciones = await db.collection('publicacionesPausa').find({ estado: 'aprobada' }).sort({ creadoEn: -1 }).limit(50).toArray()
          const ids = publicaciones.map((p) => p._id)
          const respuestas = ids.length ? await db.collection('respuestasPausa').find({ publicacionId: { $in: ids }, estado: 'aprobada' }).sort({ creadoEn: 1 }).toArray() : []
          const reacciones = ids.length ? await db.collection('reaccionesPausa').find({ publicacionId: { $in: ids } }).toArray() : []
          const autorIds = [...new Set(publicaciones.filter((p) => p.autorId).map((p) => p.autorId.toString()))].map((id) => new ObjectId(id))
          const perfiles = autorIds.length ? await db.collection('terapeutas').find({ usuarioId: { $in: autorIds }, estado: 'aprobado' }).toArray() : []
          const perfilDe = (p) => perfiles.find((t) => p.autorId && t.usuarioId.toString() === p.autorId.toString())
          const miId = usuario ? usuario._id.toString() : null
          const reaccion = (lista, tipo) => ({ cantidad: lista.filter((r) => r.tipo === tipo).length, yo: Boolean(miId && lista.some((r) => r.tipo === tipo && r.usuarioId.toString() === miId)) })
          return publicaciones.map((p) => {
            const propias = reacciones.filter((r) => !r.respuestaId && r.publicacionId.toString() === p._id.toString())
            const perfil = perfilDe(p)
            return { _id: p._id.toString(), autorNombre: perfil?.nombrePublico || p.autorNombre, autorTipo: p.autorTipo, autorTerapeutaId: perfil ? perfil._id.toString() : null, autorEspecialidad: perfil ? (perfil.disciplinas || []).join(' · ') : '', autorFoto: perfil?.fotoUrl || null, tipo: p.tipo, plantilla: p.plantilla, texto: p.texto, creadoEn: p.creadoEn,
              esPropia: Boolean(miId && p.autorId && p.autorId.toString() === miId),
              meResuena: reaccion(propias, 'me-resuena'), guardada: reaccion(propias, 'guardar').yo,
              respuestas: respuestas.filter((r) => r.publicacionId.toString() === p._id.toString()).map((r) => ({ _id: r._id.toString(), autorNombre: r.autorNombre, texto: r.texto, creadoEn: r.creadoEn, esPropia: Boolean(miId && r.autorId.toString() === miId), meResuena: reaccion(reacciones.filter((x) => x.respuestaId && x.respuestaId.toString() === r._id.toString()), 'me-resuena') })) }
          })
        })
        return Response.json({ ok: true, publicaciones: datos })
      } catch (error) { return Response.json({ ok: false, error: error.message }, { status: 500 }) }
        }

            if (url.pathname === '/api/pausa' && request.method === 'POST') {
      try {
        const datos = await request.json()
        const tipos = ['frase', 'reflexion', 'practica', 'tip', 'pregunta']
        const aliasPlantilla = {
          vacia: 'vacio', calma: 'cielo', energia: 'sol',
          naturaleza: 'bosque', constelaciones: 'luna', espiritualidad: 'astrologia'
        }
        const plantilla = aliasPlantilla[datos.plantilla] || datos.plantilla
        const plantillas = [
          'vacio', 'luna', 'sol', 'cielo', 'bosque',
          'tarot', 'yoga', 'reiki', 'meditacion', 'astrologia'
        ]

        if (!tipos.includes(datos.tipo)) {
          return Response.json({ ok: false, error: 'Tipo no válido' }, { status: 400 })
        }
        if (!plantillas.includes(plantilla)) {
          return Response.json({ ok: false, error: 'Plantilla no válida' }, { status: 400 })
        }
        const texto = (datos.texto || '').trim()
        if (!texto || texto.length > 500) {
          return Response.json(
            { ok: false, error: 'El texto debe tener entre 1 y 500 caracteres' },
            { status: 400 }
          )
        }

        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta para publicar', codigo: 401 }
          if (usuario.estado !== 'activa') {
            return { error: 'Tu cuenta está suspendida', codigo: 403 }
          }

          const fecha = fechaArgentina()
          const yaPublico = await db.collection('publicacionesPausa').findOne({
            autorId: usuario._id,
            fecha
          })
          if (yaPublico) {
            return {
              error: 'Ya publicaste hoy en Pausa. Mañana podés compartir otra vez.',
              codigo: 400
            }
          }

          await db.collection('publicacionesPausa').insertOne({
            autorId: usuario._id,
            autorTipo: 'usuario',
            autorNombre: usuario.nombre,
            tipo: datos.tipo,
            plantilla,
            texto,
            estado: usuario.email === env.ADMIN_EMAIL ? 'aprobada' : 'en-revision',
            fecha,
            creadoEn: new Date()
          })
          return { ok: true, estado: usuario.email === env.ADMIN_EMAIL ? 'aprobada' : 'en-revision' }
        })

        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true, estado: resultado.estado })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }    

        if (url.pathname === '/api/mi-camino/pausa' && request.method === 'GET') {
      try {
        const datos = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }

          const mias = await db.collection('publicacionesPausa')
            .find({ autorId: usuario._id, estado: { $ne: 'eliminada' } }).sort({ creadoEn: -1 }).limit(50).toArray()
          const idsMias = mias.map((p) => p._id)
          const reacciones = idsMias.length
            ? await db.collection('reaccionesPausa').find({ publicacionId: { $in: idsMias }, respuestaId: null }).toArray()
            : []
          const contar = (p, tipo) => reacciones.filter(
            (r) => r.publicacionId.toString() === p._id.toString() && r.tipo === tipo).length
          const respuestasMias = idsMias.length
            ? await db.collection('respuestasPausa').find({ publicacionId: { $in: idsMias }, estado: 'aprobada' }).toArray()
            : []
          const contarRespuestas = (p) => respuestasMias.filter(
            (r) => r.publicacionId.toString() === p._id.toString()).length

          const misGuardadas = await db.collection('reaccionesPausa')
            .find({ usuarioId: usuario._id, tipo: 'guardar', respuestaId: null })
            .sort({ _id: -1 }).limit(50).toArray()
          const idsGuardadas = misGuardadas.map((r) => r.publicacionId)
          const guardadas = idsGuardadas.length
            ? await db.collection('publicacionesPausa')
                .find({ _id: { $in: idsGuardadas }, estado: 'aprobada' }).toArray()
            : []
          const orden = new Map(idsGuardadas.map((id, i) => [id.toString(), i]))
          guardadas.sort((a, b) => orden.get(a._id.toString()) - orden.get(b._id.toString()))

          return {
            misPublicaciones: mias.map((p) => ({
              _id: p._id.toString(), tipo: p.tipo, texto: p.texto, estado: p.estado,
              creadoEn: p.creadoEn, meResuena: contar(p, 'me-resuena'),
              guardadas: contar(p, 'guardar'), compartidos: p.compartidos || 0, respuestas: contarRespuestas(p)
            })),
            guardadas: guardadas.map((p) => ({
              _id: p._id.toString(), autorNombre: p.autorNombre, tipo: p.tipo, texto: p.texto
            }))
          }
        })
        if (datos.error) return Response.json({ ok: false, error: datos.error }, { status: datos.codigo })
        return Response.json({ ok: true, ...datos })
      } catch (error) { return Response.json({ ok: false, error: error.message }, { status: 500 }) }
    }

if (url.pathname.startsWith('/api/pausa/') && request.method === 'POST') {
      try {
        const partes = url.pathname.split('/').filter(Boolean)
        const datos = await request.json().catch(() => ({}))
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta para participar', codigo: 401 }
          if (usuario.estado !== 'activa') return { error: 'Tu cuenta está suspendida', codigo: 403 }
          if (partes.length === 4 && partes[3] === 'eliminar') {
            if (!ObjectId.isValid(partes[2])) return { error: 'Publicación no válida', codigo: 400 }
            const publicacion = await db.collection('publicacionesPausa').findOne({ _id: new ObjectId(partes[2]) })
            if (!publicacion || publicacion.estado === 'eliminada') return { error: 'Publicación no encontrada', codigo: 404 }
            const esAutor = publicacion.autorId && publicacion.autorId.toString() === usuario._id.toString()
            const esAdmin = env.ADMIN_EMAIL && usuario.email === env.ADMIN_EMAIL
            if (!esAutor && !esAdmin) return { error: 'Solo podés eliminar tus publicaciones', codigo: 403 }
            await db.collection('publicacionesPausa').updateOne(
              { _id: publicacion._id },
              { $set: { estado: 'eliminada', eliminadaEn: new Date(), eliminadaPor: usuario._id } })
            await db.collection('notificaciones').deleteMany({ publicacionId: publicacion._id })
            return { ok: true }
          }
          if (partes.length === 4 && partes[3] === 'compartir') {
            if (!ObjectId.isValid(partes[2])) return { error: 'Publicación no válida', codigo: 400 }
            const r = await db.collection('publicacionesPausa').updateOne(
              { _id: new ObjectId(partes[2]), estado: 'aprobada' },
              { $inc: { compartidos: 1 } })
            if (!r.matchedCount) return { error: 'Publicación no encontrada', codigo: 404 }
            const doc = await db.collection('publicacionesPausa').findOne({ _id: new ObjectId(partes[2]) })
            return { ok: true, cantidad: doc.compartidos || 1 }
          }
          
          if (partes.length === 4 && partes[3] === 'respuestas') {
            if (!ObjectId.isValid(partes[2])) return { error: 'Publicación no válida', codigo: 400 }
            const texto = (datos.texto || '').trim()
            if (!texto || texto.length > 500) return { error: 'La respuesta debe tener entre 1 y 500 caracteres', codigo: 400 }
            if (/@|https?:|www\.|\.com|\.ar\b|whatsapp|instagram|facebook|telegram|tiktok/.test(texto.toLowerCase()) || texto.replace(/\D/g, '').length >= 7) return { error: 'En las respuestas no se pueden compartir contactos ni enlaces. Respondé desde tu experiencia.', codigo: 400 }
            const publicacion = await db.collection('publicacionesPausa').findOne({ _id: new ObjectId(partes[2]), estado: 'aprobada' })
            if (!publicacion) return { error: 'Publicación no encontrada', codigo: 404 }
            if (publicacion.tipo !== 'pregunta') return { error: 'Solo se pueden responder las preguntas', codigo: 400 }
            if (publicacion.autorId && publicacion.autorId.toString() === usuario._id.toString()) return { error: 'No podés responder tu propia pregunta. Podés marcar Me resuena en las respuestas.', codigo: 403 }
            if (await db.collection('respuestasPausa').findOne({ publicacionId: publicacion._id, autorId: usuario._id })) return { error: 'Ya respondiste esta pregunta', codigo: 400 }
            const ins = await db.collection('respuestasPausa').insertOne({ publicacionId: publicacion._id, autorId: usuario._id, autorNombre: usuario.nombre, texto, estado: 'aprobada', creadoEn: new Date() })
            await notificar(db, { destinoId: publicacion.autorId, tipo: 'respuesta-pregunta', actor: usuario, publicacionId: publicacion._id, respuestaId: ins.insertedId, texto: publicacion.texto })
            return { ok: true, respuesta: { _id: ins.insertedId.toString(), autorNombre: usuario.nombre, texto, esPropia: true, meResuena: { cantidad: 0, yo: false } } }
          }
          if (partes.length === 4 && partes[3] === 'reaccion') {
            if (!ObjectId.isValid(partes[2])) return { error: 'Publicación no válida', codigo: 400 }
            if (!['me-resuena', 'guardar'].includes(datos.tipo)) return { error: 'Reacción no válida', codigo: 400 }
            const publicacion = await db.collection('publicacionesPausa').findOne({ _id: new ObjectId(partes[2]), estado: 'aprobada' })
            if (!publicacion) return { error: 'Publicación no encontrada', codigo: 404 }
            if (datos.tipo === 'me-resuena' && publicacion.autorId && publicacion.autorId.toString() === usuario._id.toString()) return { error: 'No podés marcar Me resuena en tu propia publicación', codigo: 403 }
            const filtro = { publicacionId: publicacion._id, respuestaId: null, usuarioId: usuario._id, tipo: datos.tipo }
            const existente = await db.collection('reaccionesPausa').findOne(filtro)
            if (existente) await db.collection('reaccionesPausa').deleteOne({ _id: existente._id }); else await db.collection('reaccionesPausa').insertOne({ ...filtro, creadoEn: new Date() })
            if (!existente && datos.tipo === 'me-resuena') await notificar(db, { destinoId: publicacion.autorId, tipo: 'me-resuena-publicacion', actor: usuario, publicacionId: publicacion._id, texto: publicacion.texto })
            return { ok: true, activa: !existente, cantidad: await db.collection('reaccionesPausa').countDocuments({ publicacionId: publicacion._id, respuestaId: null, tipo: datos.tipo }) }
          }
          if (partes.length === 5 && partes[2] === 'respuestas' && partes[4] === 'reaccion') {
            if (!ObjectId.isValid(partes[3])) return { error: 'Respuesta no válida', codigo: 400 }
            const respuesta = await db.collection('respuestasPausa').findOne({ _id: new ObjectId(partes[3]), estado: 'aprobada' })
            if (!respuesta) return { error: 'Respuesta no encontrada', codigo: 404 }
            if (respuesta.autorId.toString() === usuario._id.toString()) return { error: 'No podés marcar Me resuena en tu propia respuesta', codigo: 403 }
            const filtro = { publicacionId: respuesta.publicacionId, respuestaId: respuesta._id, usuarioId: usuario._id, tipo: 'me-resuena' }
            const existente = await db.collection('reaccionesPausa').findOne(filtro)
            if (existente) await db.collection('reaccionesPausa').deleteOne({ _id: existente._id }); else await db.collection('reaccionesPausa').insertOne({ ...filtro, creadoEn: new Date() })
            if (!existente) await notificar(db, { destinoId: respuesta.autorId, tipo: 'me-resuena-respuesta', actor: usuario, publicacionId: respuesta.publicacionId, respuestaId: respuesta._id, texto: respuesta.texto })
            return { ok: true, activa: !existente, cantidad: await db.collection('reaccionesPausa').countDocuments({ respuestaId: respuesta._id, tipo: 'me-resuena' }) }
          }
          return { error: 'Ruta no encontrada', codigo: 404 }
        })
        if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
        return Response.json(resultado)
      } catch (error) { return Response.json({ ok: false, error: error.message }, { status: 500 }) }
        }


    if (url.pathname === '/api/notificaciones' && request.method === 'GET') {
      try {
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
          const lista = await db.collection('notificaciones')
            .find({ destinoId: usuario._id }).sort({ creadoEn: -1 }).limit(100).toArray()
          const grupos = new Map()
          for (const n of lista) {
            const agrupable = n.tipo === 'me-resuena-publicacion' || n.tipo === 'me-resuena-respuesta'
            const clave = agrupable ? `${n.tipo}:${n.publicacionId}:${n.respuestaId || ''}` : n._id.toString()
            if (!grupos.has(clave)) {
              grupos.set(clave, {
                id: clave, tipo: n.tipo, cantidad: 0, actores: new Set(),
                actorNombre: n.actorNombre,
                actorTerapeutaId: n.actorTerapeutaId ? n.actorTerapeutaId.toString() : null,
                publicacionId: n.publicacionId ? n.publicacionId.toString() : null,
                  conversacionId: n.conversacionId ? n.conversacionId.toString() : null,
                texto: n.texto, creadoEn: n.creadoEn, leida: true
              })
            }
            const g = grupos.get(clave)
            g.cantidad += 1
            if (n.actorId) g.actores.add(n.actorId.toString())
            if (!n.leida) g.leida = false
          }
          const notificaciones = [...grupos.values()].slice(0, 30).map((g) => ({
            ...g, personas: g.actores.size || g.cantidad, actores: undefined
          }))
          return { notificaciones, noLeidas: notificaciones.filter((n) => !n.leida).length }
        })
        if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
        return Response.json({ ok: true, ...resultado })
      } catch (error) { return Response.json({ ok: false, error: error.message }, { status: 500 }) }
    }

    if (url.pathname === '/api/notificaciones/leidas' && request.method === 'POST') {
      try {
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
          await db.collection('notificaciones').updateMany(
            { destinoId: usuario._id, leida: false }, { $set: { leida: true } })
          return { ok: true }
        })
        if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
        return Response.json({ ok: true })
      } catch (error) { return Response.json({ ok: false, error: error.message }, { status: 500 }) }
    }

        if (url.pathname === '/api/cuentas/registro' && request.method === 'POST') {
      try {
        const datos = await request.json()
        const nombre = (datos.nombre || '').trim()
        const email = (datos.email || '').trim().toLowerCase()
        const clave = datos.clave || ''
        const generos = ['femenino', 'masculino', 'no-decir']
        const genero = generos.includes(datos.genero) ? datos.genero : 'no-decir'

        if (!nombre) {
          return Response.json({ ok: false, error: 'Falta el nombre' }, { status: 400 })
        }
        if (!email.includes('@')) {
          return Response.json({ ok: false, error: 'Email no válido' }, { status: 400 })
        }
        if (clave.length < 8) {
          return Response.json(
            { ok: false, error: 'La clave debe tener al menos 8 caracteres' },
            { status: 400 }
          )
        }

        const resultado = await conBase(env, async (db) => {
          const existe = await db.collection('usuarios').findOne({ email })
          if (existe) return { error: 'Ese email ya tiene una cuenta' }

          const { sal, claveCifrada } = await cifrarClave(clave)
          const usuario = {
            nombre,
            email,
            sal,
            claveCifrada,
            genero,
            esTerapeuta: false,
            estado: 'activa',
            creadoEn: new Date()
          }
          const insercion = await db.collection('usuarios').insertOne(usuario)
          usuario._id = insercion.insertedId
          const token = await iniciarSesion(db, usuario._id)
          return { usuario, token }
        })

        if (resultado.error) {
          return Response.json({ ok: false, error: resultado.error }, { status: 400 })
        }

        return Response.json(
          { ok: true, usuario: usuarioPublico(resultado.usuario, env) },
          { headers: { 'Set-Cookie': cookieSesion(resultado.token) } }
        )
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/cuentas/ingreso' && request.method === 'POST') {
      try {
        const datos = await request.json()
        const email = (datos.email || '').trim().toLowerCase()
        const clave = datos.clave || ''

        const resultado = await conBase(env, async (db) => {
          const usuario = await db.collection('usuarios').findOne({ email })
          if (!usuario) return { error: 'Email o clave incorrectos' }
          const correcta = await claveCorrecta(clave, usuario.sal, usuario.claveCifrada)
          if (!correcta) return { error: 'Email o clave incorrectos' }
          if (usuario.estado !== 'activa') return { error: 'La cuenta está suspendida' }
          const token = await iniciarSesion(db, usuario._id)
          return { usuario, token }
        })

        if (resultado.error) {
          return Response.json({ ok: false, error: resultado.error }, { status: 400 })
        }

        return Response.json(
          { ok: true, usuario: usuarioPublico(resultado.usuario, env) },
          { headers: { 'Set-Cookie': cookieSesion(resultado.token) } }
        )
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/cuentas/yo' && request.method === 'GET') {
      try {
        const token = tokenDePedido(request)
        if (!token) return Response.json({ ok: true, usuario: null })

        const usuario = await conBase(env, async (db) => {
          const sesion = await db.collection('sesionesIngreso').findOne({
            tokenHuella: await huellaToken(token),
            expiraEn: { $gt: new Date() }
          })
          if (!sesion) return null
          return db.collection('usuarios').findOne({ _id: new ObjectId(sesion.usuarioId) })
        })

        return Response.json({
          ok: true,
          usuario: usuario ? usuarioPublico(usuario, env) : null
        })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/cuentas/salir' && request.method === 'POST') {
      try {
        const token = tokenDePedido(request)
        if (token) {
                    await conBase(env, async (db) =>
            db.collection('sesionesIngreso').deleteOne({
              tokenHuella: await huellaToken(token)
            })
          )
        }
        return Response.json(
          { ok: true },
          { headers: { 'Set-Cookie': cookieSalir() } }
        )
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

        if (url.pathname === '/api/admin/pausa' && request.method === 'GET') {
      try {
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario || usuario.email !== env.ADMIN_EMAIL) {
            return { error: 'No autorizado', codigo: 403 }
          }
          const publicaciones = await db
            .collection('publicacionesPausa')
            .find({ estado: 'en-revision' })
            .sort({ creadoEn: 1 })
            .limit(100)
            .toArray()
          return { publicaciones }
        })

        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({
          ok: true,
          publicaciones: resultado.publicaciones.map((p) => ({
            ...p,
            _id: p._id.toString(),
            autorId: p.autorId ? p.autorId.toString() : null
          }))
        })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname.startsWith('/api/admin/pausa/') && request.method === 'POST') {
      try {
        const partes = url.pathname.split('/')
        const id = partes[4]
        const accion = partes[5]
        const estados = { aprobar: 'aprobada', rechazar: 'rechazada' }
        if (!estados[accion]) {
          return Response.json({ ok: false, error: 'Acción no válida' }, { status: 400 })
        }

        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario || usuario.email !== env.ADMIN_EMAIL) {
            return { error: 'No autorizado', codigo: 403 }
          }
          const publicacion = await db.collection('publicacionesPausa').findOne({ _id: new ObjectId(id) })
          await db.collection('publicacionesPausa').updateOne(
            { _id: new ObjectId(id) },
            { $set: { estado: estados[accion], moderadoEn: new Date() } }
          )
          if (accion === 'aprobar' && publicacion && publicacion.estado !== 'aprobada') {
            await notificar(db, { destinoId: publicacion.autorId, tipo: 'publicacion-aprobada', actor: null, publicacionId: publicacion._id, texto: publicacion.texto })
          }
          return { ok: true }
        })

        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

  

      if (url.pathname === '/api/radio' && request.method === 'GET') {
        try {
          const resultado = await conBase(env, async (db) => {
            const lista = await db.collection('radioPistas').find({}).sort({ orden: 1, creadaEn: 1 }).toArray()
            const usuario = await usuarioDePedido(db, request)
            let meGusta = false
            if (usuario) {
              meGusta = Boolean(await db.collection('radioMeGusta').findOne({ usuarioId: usuario._id }))
            }
            return {
              pistas: lista.map((x) => ({
                id: x._id.toString(), titulo: x.titulo, duracion: x.duracion,
                url: `/api/radio/audio/${x._id.toString()}`
              })),
              meGusta, haySesion: Boolean(usuario), ahora: Date.now()
            }
          })
          return Response.json({ ok: true, ...resultado })
        } catch (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 })
        }
      }

      if (url.pathname.startsWith('/api/radio/audio/') && request.method === 'GET') {
        try {
          const id = url.pathname.split('/')[4]
          const pista = await conBase(env, (db) => db.collection('radioPistas').findOne({ _id: new ObjectId(id) }))
          if (!pista) return new Response('No encontrada', { status: 404 })
          const rango = request.headers.get('range')
          let objeto, estado = 200
          const cabeceras = { 'Content-Type': pista.tipo || 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' }
          if (rango) {
            const m = rango.match(/bytes=(\d+)-(\d*)/)
            const inicio = m ? Number(m[1]) : 0
            const fin = m && m[2] ? Number(m[2]) : undefined
            objeto = await env.RADIO.get(pista.clave, { range: { offset: inicio, length: fin !== undefined ? fin - inicio + 1 : undefined } })
            if (!objeto) return new Response('No encontrada', { status: 404 })
            estado = 206
            const total = objeto.size
            const ultimo = fin !== undefined ? Math.min(fin, total - 1) : total - 1
            cabeceras['Content-Range'] = `bytes ${inicio}-${ultimo}/${total}`
            cabeceras['Content-Length'] = String(ultimo - inicio + 1)
          } else {
            objeto = await env.RADIO.get(pista.clave)
            if (!objeto) return new Response('No encontrada', { status: 404 })
            cabeceras['Content-Length'] = String(objeto.size)
          }
          return new Response(objeto.body, { status: estado, headers: cabeceras })
        } catch (error) {
          return new Response(error.message, { status: 500 })
        }
      }

      if (url.pathname === '/api/radio/me-gusta' && request.method === 'POST') {
        try {
          const resultado = await conBase(env, async (db) => {
            const usuario = await usuarioDePedido(db, request)
            if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
            const existe = await db.collection('radioMeGusta').findOne({ usuarioId: usuario._id })
            if (existe) {
              await db.collection('radioMeGusta').deleteOne({ _id: existe._id })
              return { meGusta: false }
            }
            await db.collection('radioMeGusta').insertOne({ usuarioId: usuario._id, creadaEn: new Date() })
            return { meGusta: true }
          })
          if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
          return Response.json({ ok: true, meGusta: resultado.meGusta })
        } catch (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 })
        }
      }

      if (url.pathname === '/api/admin/radio' && request.method === 'GET') {
        try {
          const resultado = await conBase(env, async (db) => {
            const usuario = await usuarioDePedido(db, request)
            if (!usuario || !env.ADMIN_EMAIL || usuario.email !== env.ADMIN_EMAIL) return { error: 'No autorizado', codigo: 403 }
            const lista = await db.collection('radioPistas').find({}).sort({ orden: 1, creadaEn: 1 }).toArray()
            const totalMeGusta = await db.collection('radioMeGusta').countDocuments({})
            return {
              pistas: lista.map((x) => ({
                id: x._id.toString(), titulo: x.titulo, duracion: x.duracion, fuente: x.fuente || ''
              })),
              totalMeGusta
            }
          })
          if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
          return Response.json({ ok: true, ...resultado })
        } catch (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 })
        }
      }

      if (url.pathname === '/api/admin/radio' && request.method === 'POST') {
        try {
          const formulario = await request.formData()
          const archivo = formulario.get('archivo')
          const titulo = (formulario.get('titulo') || '').trim()
          const fuente = (formulario.get('fuente') || '').trim()
          const duracion = Number(formulario.get('duracion'))
          if (!archivo || !titulo || !duracion) return Response.json({ ok: false, error: 'Faltan archivo, título o duración' }, { status: 400 })
          const resultado = await conBase(env, async (db) => {
            const usuario = await usuarioDePedido(db, request)
            if (!usuario || !env.ADMIN_EMAIL || usuario.email !== env.ADMIN_EMAIL) return { error: 'No autorizado', codigo: 403 }
            const clave = `${Date.now()}-${archivo.name.replace(/[^A-Za-z0-9._-]/g, '_')}`
            await env.RADIO.put(clave, archivo.stream(), { httpMetadata: { contentType: archivo.type || 'audio/mpeg' } })
            await db.collection('radioPistas').insertOne({
              titulo, fuente, duracion, clave, tipo: archivo.type || 'audio/mpeg', creadaEn: new Date()
            })
            return {}
          })
          if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
          return Response.json({ ok: true })
        } catch (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 })
        }
      }


      if (url.pathname === '/api/admin/radio/orden' && request.method === 'POST') {
        try {
          const datos = await request.json()
          const resultado = await conBase(env, async (db) => {
            const usuario = await usuarioDePedido(db, request)
            if (!usuario || !env.ADMIN_EMAIL || usuario.email !== env.ADMIN_EMAIL) return { error: 'No autorizado', codigo: 403 }
            const ids = Array.isArray(datos.ids) ? datos.ids : []
            for (let i = 0; i < ids.length; i++) {
              await db.collection('radioPistas').updateOne({ _id: new ObjectId(ids[i]) }, { $set: { orden: i } })
            }
            return {}
          })
          if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
          return Response.json({ ok: true })
        } catch (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 })
        }
      }

      if (url.pathname.startsWith('/api/admin/radio/') && request.method === 'POST') {
        try {
          const id = url.pathname.split('/')[4]
          const resultado = await conBase(env, async (db) => {
            const usuario = await usuarioDePedido(db, request)
            if (!usuario || !env.ADMIN_EMAIL || usuario.email !== env.ADMIN_EMAIL) return { error: 'No autorizado', codigo: 403 }
            const pista = await db.collection('radioPistas').findOne({ _id: new ObjectId(id) })
            if (!pista) return { error: 'Pista no encontrada', codigo: 404 }
            await env.RADIO.delete(pista.clave)
            await db.collection('radioPistas').deleteOne({ _id: pista._id })
            return {}
          })
          if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
          return Response.json({ ok: true })
        } catch (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 })
        }
      }

      if (url.pathname === '/api/voces' && request.method === 'GET') {
        try {
          const voces = await conBase(env, async (db) => {
            const lista = await db.collection('terapeutas')
              .find({ estado: 'aprobado', vozVideoId: { $exists: true, $ne: null } })
              .sort({ vozActualizadaEn: -1 }).toArray()
            return lista.map((t) => ({
              terapeutaId: t._id.toString(),
              nombrePublico: t.nombrePublico,
              disciplinas: t.disciplinas || [],
              fotoUrl: t.fotoUrl || null,
              videoId: t.vozVideoId,
              esShort: Boolean(t.vozEsShort)
            }))
          })
          return Response.json({ ok: true, voces })
        } catch (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 })
        }
      }

      if (url.pathname === '/api/terapeutas/mi-voz' && request.method === 'GET') {
        try {
          const resultado = await conBase(env, async (db) => {
            const usuario = await usuarioDePedido(db, request)
            if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
            const perfil = await db.collection('terapeutas').findOne({ usuarioId: usuario._id })
            if (!perfil) return { voz: null }
            return { voz: {
              videoId: perfil.vozVideoId || null,
              esShort: Boolean(perfil.vozEsShort),
              pendienteId: perfil.vozPendienteId || null,
              pendienteEsShort: Boolean(perfil.vozPendienteEsShort),
              estado: perfil.vozEstado || null
            } }
          })
          if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
          return Response.json({ ok: true, voz: resultado.voz })
        } catch (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 })
        }
      }

      if (url.pathname === '/api/terapeutas/mi-voz' && request.method === 'POST') {
        try {
          const datos = await request.json()
          const enlace = (datos.enlace || '').trim()
          const m = enlace.match(/(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/)
          if (!m) return Response.json({ ok: false, error: 'Pegá un enlace válido de YouTube' }, { status: 400 })
          const videoId = m[1]
          const esShort = enlace.includes('/shorts/')
          const resultado = await conBase(env, async (db) => {
            const usuario = await usuarioDePedido(db, request)
            if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
            const perfil = await db.collection('terapeutas').findOne({ usuarioId: usuario._id })
            if (!perfil) return { error: 'Primero completá tu perfil de terapeuta', codigo: 400 }
            const esAdmin = env.ADMIN_EMAIL && usuario.email === env.ADMIN_EMAIL
            if (esAdmin) {
              await db.collection('terapeutas').updateOne({ _id: perfil._id }, { $set: {
                vozVideoId: videoId, vozEsShort: esShort,
                vozPendienteId: null, vozPendienteEsShort: false,
                vozEstado: 'aprobada', vozActualizadaEn: new Date()
              } })
              return { estado: 'aprobada' }
            }
            await db.collection('terapeutas').updateOne({ _id: perfil._id }, { $set: {
              vozPendienteId: videoId, vozPendienteEsShort: esShort, vozEstado: 'en-revision'
            } })
            return { estado: 'en-revision' }
          })
          if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
          return Response.json({ ok: true, estado: resultado.estado })
        } catch (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 })
        }
      }

      if (url.pathname === '/api/admin/voces' && request.method === 'GET') {
        try {
          const resultado = await conBase(env, async (db) => {
            const usuario = await usuarioDePedido(db, request)
            if (!usuario || !env.ADMIN_EMAIL || usuario.email !== env.ADMIN_EMAIL) return { error: 'No autorizado', codigo: 403 }
            const lista = await db.collection('terapeutas')
              .find({ vozEstado: 'en-revision' }).toArray()
            return { voces: lista.map((t) => ({
              terapeutaId: t._id.toString(),
              nombrePublico: t.nombrePublico,
              disciplinas: t.disciplinas || [],
              fotoUrl: t.fotoUrl || null,
              videoId: t.vozPendienteId,
              esShort: Boolean(t.vozPendienteEsShort)
            })) }
          })
          if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
          return Response.json({ ok: true, voces: resultado.voces })
        } catch (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 })
        }
      }

      if (url.pathname.startsWith('/api/admin/voces/') && request.method === 'POST') {
        try {
          const id = url.pathname.split('/')[4]
          const datos = await request.json()
          const resultado = await conBase(env, async (db) => {
            const usuario = await usuarioDePedido(db, request)
            if (!usuario || !env.ADMIN_EMAIL || usuario.email !== env.ADMIN_EMAIL) return { error: 'No autorizado', codigo: 403 }
            const perfil = await db.collection('terapeutas').findOne({ _id: new ObjectId(id) })
            if (!perfil || !perfil.vozPendienteId) return { error: 'No hay Voz en revisión', codigo: 400 }
            if (datos.accion === 'aprobar') {
              await db.collection('terapeutas').updateOne({ _id: perfil._id }, { $set: {
                vozVideoId: perfil.vozPendienteId, vozEsShort: Boolean(perfil.vozPendienteEsShort),
                vozPendienteId: null, vozPendienteEsShort: false,
                vozEstado: 'aprobada', vozActualizadaEn: new Date()
              } })
            } else if (datos.accion === 'rechazar') {
              await db.collection('terapeutas').updateOne({ _id: perfil._id }, { $set: {
                vozPendienteId: null, vozPendienteEsShort: false, vozEstado: 'rechazada'
              } })
            } else return { error: 'Acción no válida', codigo: 400 }
            return {}
          })
          if (resultado.error) return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
          return Response.json({ ok: true })
        } catch (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 })
        }
      }

      if (url.pathname === '/api/terapeutas/mi-perfil' && request.method === 'GET') {
      try {
        const perfil = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return null
          return db.collection('terapeutas').findOne({ usuarioId: usuario._id })
        })
        return Response.json({
          ok: true,
          perfil: perfil
            ? { ...perfil, _id: perfil._id.toString(), usuarioId: perfil.usuarioId.toString() }
            : null
        })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/terapeutas/mi-perfil' && request.method === 'POST') {
      try {
        const datos = await request.json()
        const disciplinasValidas = [
          'reiki', 'tarot', 'meditacion', 'yoga', 'constelaciones',
          'astrologia', 'registros-akashicos', 'biodescodificacion',
          'flores-de-bach', 'masajes', 'sonoterapia', 'otra'
        ]
        const mediosValidos = ['transferencia', 'mercado-pago', 'paypal', 'efectivo']
        const modalidades = ['online', 'presencial', 'ambas']

        const nombrePublico = (datos.nombrePublico || '').trim()
        const descripcion = (datos.descripcion || '').trim()
        const disciplinas = Array.isArray(datos.disciplinas)
          ? datos.disciplinas.filter((d) => disciplinasValidas.includes(d))
          : []
        const mediosPago = Array.isArray(datos.mediosPago)
          ? datos.mediosPago.filter((m) => mediosValidos.includes(m))
          : []
        const modalidad = modalidades.includes(datos.modalidad) ? datos.modalidad : 'online'
        const ciudad = (datos.ciudad || '').trim()
        const provincia = (datos.provincia || '').trim()
        const fotoValida = (v, max) =>
          typeof v === 'string' && v.startsWith('data:image/jpeg;base64,') && v.length < max
        const fotoUrl = datos.fotoUrl === '' ? null
          : fotoValida(datos.fotoUrl, 400000) ? datos.fotoUrl : undefined
        const portadaUrl = datos.portadaUrl === '' ? null
          : fotoValida(datos.portadaUrl, 700000) ? datos.portadaUrl : undefined

        if (!nombrePublico) {
          return Response.json({ ok: false, error: 'Falta el nombre público' }, { status: 400 })
        }
        if (disciplinas.length === 0) {
          return Response.json({ ok: false, error: 'Elegí al menos una disciplina' }, { status: 400 })
        }
        if (!descripcion || descripcion.length > 1000) {
          return Response.json(
            { ok: false, error: 'La descripción debe tener entre 1 y 1000 caracteres' },
            { status: 400 }
          )
        }
        if (mediosPago.length === 0) {
          return Response.json(
            { ok: false, error: 'Marcá al menos un medio de pago que aceptás' },
            { status: 400 }
          )
        }
        if (modalidad !== 'online' && (!ciudad || !provincia)) {
          return Response.json(
            { ok: false, error: 'Si atendés presencial, completá ciudad y provincia' },
            { status: 400 }
          )
        }

        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }

          const existente = await db
            .collection('terapeutas')
            .findOne({ usuarioId: usuario._id })

          const perfil = {
            usuarioId: usuario._id,
            nombrePublico,
            disciplinas,
            descripcion,
            modalidad,
            ciudad: modalidad === 'online' ? '' : ciudad,
            provincia: modalidad === 'online' ? '' : provincia,
            mediosPago,
            fotoUrl: fotoUrl === undefined ? (existente ? existente.fotoUrl || null : null) : fotoUrl,
            portadaUrl: portadaUrl === undefined ? (existente ? existente.portadaUrl || null : null) : portadaUrl,
                        estado: 'aprobado',
            destacadoHasta: existente ? existente.destacadoHasta : null,
            actualizadoEn: new Date()
          }

          if (existente) {
            await db
              .collection('terapeutas')
              .updateOne({ _id: existente._id }, { $set: perfil })
          } else {
            perfil.creadoEn = new Date()
            await db.collection('terapeutas').insertOne(perfil)
          }

          await db
            .collection('usuarios')
            .updateOne({ _id: usuario._id }, { $set: { esTerapeuta: true } })

          return { estado: perfil.estado }
        })

        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true, estado: resultado.estado })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/terapeutas' && request.method === 'GET') {
      try {
        const terapeutas = await conBase(env, (db) =>
          db
            .collection('terapeutas')
            .find({ estado: 'aprobado' })
            .sort({ destacadoHasta: -1, creadoEn: -1 })
            .limit(100)
            .toArray()
        )
        return Response.json({
          ok: true,
          terapeutas: terapeutas.map((t) => ({
            id: t._id.toString(),
            nombrePublico: t.nombrePublico,
            disciplinas: t.disciplinas,
            descripcion: t.descripcion,
            modalidad: t.modalidad,
            ciudad: t.ciudad,
            provincia: t.provincia,
            mediosPago: t.mediosPago,
            fotoUrl: t.fotoUrl || null,
            destacado: Boolean(t.destacadoHasta && new Date(t.destacadoHasta) > new Date())
          }))
        })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

        if (url.pathname.startsWith('/api/terapeutas/') && request.method === 'GET') {
      try {
        const id = url.pathname.split('/')[3]
        const resultado = await conBase(env, async (db) => {
          const terapeuta = await db
            .collection('terapeutas')
            .findOne({ _id: new ObjectId(id), estado: 'aprobado' })
          if (!terapeuta) return null
          const usuario = await usuarioDePedido(db, request)
          let siguiendo = false
          if (usuario) {
            siguiendo = Boolean(
              await db.collection('seguimientos').findOne({
                seguidorId: usuario._id,
                terapeutaId: terapeuta._id
              })
            )
          }
          const seguidores = await db.collection('seguimientos')
            .countDocuments({ terapeutaId: terapeuta._id })
          const servicios = (await db.collection('servicios')
            .find({ terapeutaId: terapeuta._id, estado: 'aprobado' })
            .sort({ creadoEn: -1 }).toArray())
            .filter((x) => !(x.tipoInicio === 'fecha' && x.fechaInicio < fechaArgentina()))
          const publicaciones = await db.collection('publicacionesPausa')
            .find({ autorId: terapeuta.usuarioId, estado: 'aprobada' })
            .sort({ creadoEn: -1 }).limit(3).toArray()
          return {
            id: terapeuta._id.toString(),
            nombrePublico: terapeuta.nombrePublico,
            fotoUrl: terapeuta.fotoUrl || null,
            portadaUrl: terapeuta.portadaUrl || null,
            seguidores,
            servicios: servicios.map((x) => ({
              id: x._id.toString(), tipo: x.tipo || 'sesion', titulo: x.titulo,
              descripcion: x.descripcion, disciplina: x.disciplina,
              duracionMin: x.duracionMin, encuentros: x.encuentros,
              duracionEncuentroHoras: x.duracionEncuentroHoras,
              duracionTotalSemanas: x.duracionTotalSemanas, formato: x.formato,
              tipoInicio: x.tipoInicio, fechaInicio: x.fechaInicio,
              mesPrevisto: x.mesPrevisto, cupoMax: x.cupoMax,
              modalidad: x.modalidad, precio: x.precio,
              tipoPrecio: x.tipoPrecio || 'fijo', moneda: x.moneda,
              destacado: Boolean(x.destacadoHasta && new Date(x.destacadoHasta) > new Date())
            })),
            publicaciones: publicaciones.map((x) => ({
              id: x._id.toString(), tipo: x.tipo, texto: x.texto, creadoEn: x.creadoEn
            })),
            disciplinas: terapeuta.disciplinas,
            descripcion: terapeuta.descripcion,
            modalidad: terapeuta.modalidad,
            ciudad: terapeuta.ciudad,
            provincia: terapeuta.provincia,
            mediosPago: terapeuta.mediosPago,
            destacado: Boolean(
              terapeuta.destacadoHasta &&
                new Date(terapeuta.destacadoHasta) > new Date()
            ),
            siguiendo,
            esPropio: Boolean(
              usuario && usuario._id.equals(terapeuta.usuarioId)
            )
          }
        })
        if (!resultado) {
          return Response.json(
            { ok: false, error: 'Terapeuta no encontrado' },
            { status: 404 }
          )
        }
        return Response.json({ ok: true, terapeuta: resultado })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/cuentas/mis-seguimientos' && request.method === 'GET') {
      try {
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
          const mios = await db.collection('seguimientos')
            .find({ seguidorId: usuario._id }).sort({ creadoEn: -1 }).toArray()
          const idsSeguidos = mios.map((x) => x.terapeutaId)
          const perfiles = idsSeguidos.length ? await db.collection('terapeutas')
            .find({ _id: { $in: idsSeguidos }, estado: 'aprobado' }).toArray() : []
          const seguidos = idsSeguidos
            .map((id) => perfiles.find((p) => p._id.equals(id)))
            .filter(Boolean)
            .map((p) => ({
              id: p._id.toString(),
              nombre: p.nombrePublico,
              fotoUrl: p.fotoUrl || null,
              especialidad: (p.disciplinas || []).join(' · ')
            }))
          const miPerfil = await db.collection('terapeutas')
            .findOne({ usuarioId: usuario._id, estado: 'aprobado' })
          let seguidores = null
          if (miPerfil) {
            const deMi = await db.collection('seguimientos')
              .find({ terapeutaId: miPerfil._id }).sort({ creadoEn: -1 }).toArray()
            const ids = deMi.map((x) => x.seguidorId)
            const cuentas = ids.length ? await db.collection('usuarios')
              .find({ _id: { $in: ids } }).toArray() : []
            const perfilesSeg = ids.length ? await db.collection('terapeutas')
              .find({ usuarioId: { $in: ids }, estado: 'aprobado' }).toArray() : []
            seguidores = ids.map((id) => {
              const cuenta = cuentas.find((c) => c._id.equals(id))
              const perfil = perfilesSeg.find((p) => p.usuarioId.equals(id))
              return {
                nombre: perfil ? perfil.nombrePublico : (cuenta ? cuenta.nombre : 'Alguien'),
                fotoUrl: perfil ? (perfil.fotoUrl || null) : null,
                especialidad: perfil ? (perfil.disciplinas || []).join(' · ') : 'Buscador',
                terapeutaId: perfil ? perfil._id.toString() : null
              }
            })
          }
          return { seguidos, seguidores }
        })
        if (resultado.error) {
          return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
        }
        return Response.json({ ok: true, ...resultado })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (
      url.pathname.startsWith('/api/terapeutas/') &&
      url.pathname.endsWith('/seguir') &&
      request.method === 'POST'
    ) {
      try {
        const id = url.pathname.split('/')[3]
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta para seguir', codigo: 401 }
          const terapeuta = await db
            .collection('terapeutas')
            .findOne({ _id: new ObjectId(id), estado: 'aprobado' })
          if (!terapeuta) return { error: 'Terapeuta no encontrado', codigo: 404 }
          if (usuario._id.equals(terapeuta.usuarioId)) {
            return { error: 'No podés seguirte a vos mismo', codigo: 400 }
          }
          const existente = await db.collection('seguimientos').findOne({
            seguidorId: usuario._id,
            terapeutaId: terapeuta._id
          })
          if (existente) {
            await db.collection('seguimientos').deleteOne({ _id: existente._id })
            return { siguiendo: false }
          }
          await db.collection('seguimientos').insertOne({
            seguidorId: usuario._id,
            terapeutaId: terapeuta._id,
            creadoEn: new Date()
          })
          const miPerfil = await db.collection('terapeutas').findOne({ usuarioId: usuario._id, estado: 'aprobado' })
          await notificar(db, { destinoId: terapeuta.usuarioId, tipo: 'nuevo-seguidor', actor: usuario, actorTerapeutaId: miPerfil ? miPerfil._id : null })
          return { siguiendo: true }
        })
        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true, siguiendo: resultado.siguiendo })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

        if (url.pathname === '/api/sesiones' && request.method === 'POST') {
      try {
        const datos = await request.json()
        const titulo = (datos.titulo || '').trim()
        const descripcion = (datos.descripcion || '').trim()
        const duracionMin = Number(datos.duracionMin)
        const precio =
          datos.precio === '' || datos.precio === null || datos.precio === undefined
            ? null
            : Number(datos.precio)
        const moneda = datos.moneda === 'USD' ? 'USD' : 'ARS'
                const tiposPrecio = ['fijo', 'desde', 'a-convenir']
        const tipoPrecio = tiposPrecio.includes(datos.tipoPrecio)
          ? datos.tipoPrecio
          : 'fijo'
        const modalidades = ['online', 'presencial', 'ambas']
        const modalidad = modalidades.includes(datos.modalidad)
          ? datos.modalidad
          : 'online'

        if (!titulo || titulo.length > 80) {
          return Response.json(
            { ok: false, error: 'El título debe tener entre 1 y 80 caracteres' },
            { status: 400 }
          )
        }
        if (!descripcion || descripcion.length > 800) {
          return Response.json(
            { ok: false, error: 'La descripción debe tener entre 1 y 800 caracteres' },
            { status: 400 }
          )
        }
        if (![30, 45, 60, 90, 120].includes(duracionMin)) {
          return Response.json({ ok: false, error: 'Duración no válida' }, { status: 400 })
        }
                if (
          tipoPrecio !== 'a-convenir' &&
          (precio === null || !Number.isFinite(precio) || precio <= 0)
        ) {
          return Response.json({ ok: false, error: 'Precio no válido' }, { status: 400 })
        }

        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
          const terapeuta = await db
            .collection('terapeutas')
            .findOne({ usuarioId: usuario._id })
          if (!terapeuta) {
            return {
              error: 'Primero completá tu perfil de terapeuta',
              codigo: 400
            }
          }
          if (!terapeuta.disciplinas.includes(datos.disciplina)) {
            return {
              error: 'La disciplina tiene que ser una de tu perfil',
              codigo: 400
            }
          }
          const sesion = {
            terapeutaId: terapeuta._id,
            usuarioId: usuario._id,
            titulo,
            descripcion,
            disciplina: datos.disciplina,
            duracionMin,
                        tipoPrecio,
            precio: tipoPrecio === 'a-convenir' ? null : precio,
            moneda,
            modalidad,
                        estado: usuario.email === env.ADMIN_EMAIL ? 'aprobada' : 'en-revision',
            destacadoHasta: null,
            creadoEn: new Date()
          }
          const insertada = await db.collection('sesiones').insertOne(sesion)
          return { id: insertada.insertedId.toString() }
        })

        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true, id: resultado.id })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/sesiones' && request.method === 'GET') {
      try {
        const sesiones = await conBase(env, async (db) => {
          const lista = await db
            .collection('sesiones')
            .find({ estado: 'aprobado' })
            .sort({ destacadoHasta: -1, creadoEn: -1 })
            .limit(100)
            .toArray()
          const ids = [...new Set(lista.map((s) => s.terapeutaId.toString()))]
          const terapeutas = await db
            .collection('terapeutas')
            .find({ _id: { $in: ids.map((id) => new ObjectId(id)) } })
            .toArray()
          const porId = Object.fromEntries(
            terapeutas.map((t) => [t._id.toString(), t])
          )
          return lista.map((s) => ({
            id: s._id.toString(),
            titulo: s.titulo,
            descripcion: s.descripcion,
            disciplina: s.disciplina,
            duracionMin: s.duracionMin,
            precio: s.precio,
                        tipoPrecio: s.tipoPrecio || 'fijo',
            moneda: s.moneda,
            modalidad: s.modalidad,
            destacado: Boolean(
              s.destacadoHasta && new Date(s.destacadoHasta) > new Date()
            ),
            terapeutaId: s.terapeutaId.toString(),
            terapeutaNombre: porId[s.terapeutaId.toString()]
              ? porId[s.terapeutaId.toString()].nombrePublico
              : '',
            mediosPago: porId[s.terapeutaId.toString()]
              ? porId[s.terapeutaId.toString()].mediosPago
              : [],
            terapeutaFoto: porId[s.terapeutaId.toString()]
              ? porId[s.terapeutaId.toString()].fotoUrl || null
              : null
          }))
        })
        return Response.json({ ok: true, sesiones })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/sesiones/mias' && request.method === 'GET') {
      try {
        const sesiones = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return []
          const lista = await db
            .collection('sesiones')
            .find({ usuarioId: usuario._id })
            .sort({ creadoEn: -1 })
            .toArray()
          return lista.map((s) => ({
            id: s._id.toString(),
            titulo: s.titulo,
            disciplina: s.disciplina,
            duracionMin: s.duracionMin,
            precio: s.precio,
                        tipoPrecio: s.tipoPrecio || 'fijo',
            moneda: s.moneda,
            modalidad: s.modalidad,
                        estado: s.estado
          }))
        })
        return Response.json({ ok: true, sesiones })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (
      url.pathname.startsWith('/api/sesiones/') &&
      request.method === 'DELETE'
    ) {
      try {
        const id = url.pathname.split('/')[3]
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
          const borrada = await db.collection('sesiones').deleteOne({
            _id: new ObjectId(id),
            usuarioId: usuario._id
          })
          if (borrada.deletedCount === 0) {
            return { error: 'Sesión no encontrada', codigo: 404 }
          }
          return {}
        })
        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

        if (url.pathname === '/api/admin/sesiones' && request.method === 'GET') {
      try {
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
                    if (!usuario || usuario.email !== env.ADMIN_EMAIL) {
            return { error: 'Sin permiso', codigo: 403 }
          }
          const lista = await db
            .collection('sesiones')
            .find({ estado: 'en-revision' })
            .sort({ creadoEn: 1 })
            .toArray()
          const ids = [...new Set(lista.map((s) => s.terapeutaId.toString()))]
          const terapeutas = await db
            .collection('terapeutas')
            .find({ _id: { $in: ids.map((id) => new ObjectId(id)) } })
            .toArray()
          const porId = Object.fromEntries(
            terapeutas.map((t) => [t._id.toString(), t.nombrePublico])
          )
          return {
            sesiones: lista.map((s) => ({
              id: s._id.toString(),
              titulo: s.titulo,
              descripcion: s.descripcion,
              disciplina: s.disciplina,
              duracionMin: s.duracionMin,
              precio: s.precio,
                            tipoPrecio: s.tipoPrecio || 'fijo',
              moneda: s.moneda,
              modalidad: s.modalidad,
              terapeutaNombre: porId[s.terapeutaId.toString()] || ''
            }))
          }
        })
        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true, sesiones: resultado.sesiones })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (
      url.pathname.startsWith('/api/admin/sesiones/') &&
      url.pathname.endsWith('/accion') &&
      request.method === 'POST'
    ) {
      try {
        const id = url.pathname.split('/')[4]
        const datos = await request.json()
        const estados = { aprobar: 'aprobado', rechazar: 'rechazado' }
        if (!estados[datos.accion]) {
          return Response.json({ ok: false, error: 'Acción no válida' }, { status: 400 })
        }
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
                    if (!usuario || usuario.email !== env.ADMIN_EMAIL) {
            return { error: 'Sin permiso', codigo: 403 }
          }
          await db
            .collection('sesiones')
            .updateOne(
              { _id: new ObjectId(id) },
              { $set: { estado: estados[datos.accion] } }
            )
          return {}
        })
        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

        if (url.pathname === '/api/servicios' && request.method === 'POST') {
      try {
        const datos = await request.json()
        const tipos = ['sesion', 'taller', 'curso']
        const tipo = tipos.includes(datos.tipo) ? datos.tipo : ''
        const titulo = (datos.titulo || '').trim()
        const descripcion = (datos.descripcion || '').trim()
        const modalidades = ['online', 'presencial', 'ambas']
        const modalidad = modalidades.includes(datos.modalidad)
          ? datos.modalidad
          : 'online'
        const moneda = datos.moneda === 'USD' ? 'USD' : 'ARS'
        const tiposPrecio = ['fijo', 'desde', 'a-convenir']
        const tipoPrecio = tiposPrecio.includes(datos.tipoPrecio)
          ? datos.tipoPrecio
          : 'fijo'
        const precioCrudo =
          datos.precio === '' || datos.precio === null || datos.precio === undefined
            ? null
            : Number(datos.precio)
        const precio = tipoPrecio === 'a-convenir' ? null : precioCrudo

        const numero = (v) =>
          v === '' || v === null || v === undefined ? null : Number(v)
        const duracionMin = numero(datos.duracionMin)
        const encuentros = numero(datos.encuentros)
        const duracionEncuentroHoras = numero(datos.duracionEncuentroHoras)
        const duracionTotalSemanas = numero(datos.duracionTotalSemanas)
        const cupoMax = numero(datos.cupoMax)
        const formato =
          tipo === 'curso' && datos.formato === 'grabado' ? 'grabado' : 'en-vivo'
        const tiposInicio = ['fecha', 'a-confirmar', 'inmediato', 'a-coordinar']
        let tipoInicio = tiposInicio.includes(datos.tipoInicio)
          ? datos.tipoInicio
          : 'a-confirmar'
        if (tipo === 'sesion') tipoInicio = 'a-coordinar'
        if (tipo === 'curso' && formato === 'grabado') tipoInicio = 'inmediato'
        const fechaInicio =
          tipoInicio === 'fecha' ? (datos.fechaInicio || '').trim() : ''
        const mesPrevisto =
          tipoInicio === 'a-confirmar' ? (datos.mesPrevisto || '').trim() : ''
                const diasValidos = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']
        const dias = Array.isArray(datos.dias)
          ? datos.dias.filter((d) => diasValidos.includes(d))
          : []
        const horaValida = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h || '')
        const desde = horaValida(datos.desde) ? datos.desde : ''
        const hasta = horaValida(datos.hasta) ? datos.hasta : ''
        const descansos = [0, 15, 30, 45]
        const descansoMin = descansos.includes(Number(datos.descansoMin))
          ? Number(datos.descansoMin)
          : 0
        const diaEncuentro = diasValidos.includes(datos.diaEncuentro)
          ? datos.diaEncuentro
          : ''
        const horaEncuentro = horaValida(datos.horaEncuentro)
          ? datos.horaEncuentro
          : ''

        if (!tipo) {
          return Response.json({ ok: false, error: 'Tipo no válido' }, { status: 400 })
        }
        if (!titulo || titulo.length > 80) {
          return Response.json(
            { ok: false, error: 'El título debe tener entre 1 y 80 caracteres' },
            { status: 400 }
          )
        }
        if (!descripcion || descripcion.length > 800) {
          return Response.json(
            { ok: false, error: 'La descripción debe tener entre 1 y 800 caracteres' },
            { status: 400 }
          )
        }
        if (
          tipoPrecio !== 'a-convenir' &&
          (precio === null || !Number.isFinite(precio) || precio <= 0)
        ) {
          return Response.json({ ok: false, error: 'Precio no válido' }, { status: 400 })
        }
        if (tipo === 'sesion' && ![30, 45, 60, 90, 120].includes(duracionMin)) {
          return Response.json({ ok: false, error: 'Duración no válida' }, { status: 400 })
        }
        if (tipo === 'taller') {
          if (!encuentros || encuentros < 1 || encuentros > 52) {
            return Response.json(
              { ok: false, error: 'Cantidad de encuentros no válida' },
              { status: 400 }
            )
          }
          if (
            !duracionEncuentroHoras ||
            duracionEncuentroHoras <= 0 ||
            duracionEncuentroHoras > 12
          ) {
            return Response.json(
              { ok: false, error: 'Duración del encuentro no válida' },
              { status: 400 }
            )
          }
        }
        if (tipo === 'curso') {
          if (
            !duracionTotalSemanas ||
            duracionTotalSemanas < 1 ||
            duracionTotalSemanas > 104
          ) {
            return Response.json(
              { ok: false, error: 'Duración total no válida' },
              { status: 400 }
            )
          }
          if (formato === 'en-vivo' && (!encuentros || encuentros < 1)) {
            return Response.json(
              { ok: false, error: 'Cantidad de encuentros no válida' },
              { status: 400 }
            )
          }
        }
        if (tipoInicio === 'fecha' && !/^\d{4}-\d{2}-\d{2}$/.test(fechaInicio)) {
          return Response.json(
            { ok: false, error: 'Falta la fecha de inicio' },
            { status: 400 }
          )
        }
        if (cupoMax !== null && (cupoMax < 1 || cupoMax > 1000)) {
          return Response.json({ ok: false, error: 'Cupo no válido' }, { status: 400 })
        }

                if (tipo === 'sesion') {
          if (dias.length === 0) {
            return Response.json(
              { ok: false, error: 'Elegí al menos un día de atención' },
              { status: 400 }
            )
          }
          if (!desde || !hasta || desde >= hasta) {
            return Response.json(
              { ok: false, error: 'Revisá la franja horaria' },
              { status: 400 }
            )
          }
                }

        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
          const terapeuta = await db
            .collection('terapeutas')
            .findOne({ usuarioId: usuario._id })
          if (!terapeuta) {
            return { error: 'Primero completá tu perfil de terapeuta', codigo: 400 }
          }
          if (!terapeuta.disciplinas.includes(datos.disciplina)) {
            return {
              error: 'La disciplina tiene que ser una de tu perfil',
              codigo: 400
            }
          }
          const servicio = {
            terapeutaId: terapeuta._id,
            usuarioId: usuario._id,
            tipo,
            titulo,
            descripcion,
            disciplina: datos.disciplina,
            modalidad,
            tipoPrecio,
            precio,
            moneda,
            duracionMin: tipo === 'sesion' ? duracionMin : null,
            encuentros: tipo === 'sesion' ? null : encuentros,
            duracionEncuentroHoras:
              tipo === 'taller' ? duracionEncuentroHoras : null,
            duracionTotalSemanas:
              tipo === 'curso' ? duracionTotalSemanas : null,
            formato: tipo === 'curso' ? formato : null,
            tipoInicio,
            fechaInicio,
            mesPrevisto,
            cupoMax: tipo === 'sesion' || formato === 'grabado' ? null : cupoMax,
                        dias: tipo === 'sesion' ? dias : [],
            desde: tipo === 'sesion' ? desde : '',
            hasta: tipo === 'sesion' ? hasta : '',
            descansoMin: tipo === 'sesion' ? descansoMin : 0,
            diaEncuentro:
              tipo === 'sesion' || formato === 'grabado' ? '' : diaEncuentro,
            horaEncuentro:
              tipo === 'sesion' || formato === 'grabado' ? '' : horaEncuentro,
            estado: usuario.email === env.ADMIN_EMAIL ? 'aprobada' : 'en-revision',
            destacadoHasta: null,
            creadoEn: new Date()
          }
          const insertado = await db.collection('servicios').insertOne(servicio)
          return { id: insertado.insertedId.toString() }
        })

        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true, id: resultado.id })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/servicios' && request.method === 'GET') {
      try {
        const tipo = url.searchParams.get('tipo') || ''
        const hoy = fechaArgentina()
        const filtro = { estado: 'aprobado' }
        if (['sesion', 'taller', 'curso'].includes(tipo)) filtro.tipo = tipo
        const servicios = await conBase(env, async (db) => {
          const lista = await db
            .collection('servicios')
            .find(filtro)
            .sort({ destacadoHasta: -1, creadoEn: -1 })
            .limit(100)
            .toArray()
          const vigentes = lista.filter(
            (s) => !(s.tipoInicio === 'fecha' && s.fechaInicio < hoy)
          )
          const ids = [...new Set(vigentes.map((s) => s.terapeutaId.toString()))]
          const terapeutas = await db
            .collection('terapeutas')
            .find({ _id: { $in: ids.map((id) => new ObjectId(id)) } })
            .toArray()
          const porId = Object.fromEntries(
            terapeutas.map((t) => [t._id.toString(), t])
          )
          return vigentes.map((s) => ({
            id: s._id.toString(),
            tipo: s.tipo,
            titulo: s.titulo,
            descripcion: s.descripcion,
            disciplina: s.disciplina,
            modalidad: s.modalidad,
            tipoPrecio: s.tipoPrecio,
            precio: s.precio,
            moneda: s.moneda,
            duracionMin: s.duracionMin,
            encuentros: s.encuentros,
            duracionEncuentroHoras: s.duracionEncuentroHoras,
            duracionTotalSemanas: s.duracionTotalSemanas,
            formato: s.formato,
            tipoInicio: s.tipoInicio,
            fechaInicio: s.fechaInicio,
            mesPrevisto: s.mesPrevisto,
            cupoMax: s.cupoMax,
                        dias: s.dias || [],
            desde: s.desde || '',
            hasta: s.hasta || '',
            descansoMin: s.descansoMin || 0,
            diaEncuentro: s.diaEncuentro || '',
            horaEncuentro: s.horaEncuentro || '',
            destacado: Boolean(
              s.destacadoHasta && new Date(s.destacadoHasta) > new Date()
            ),
            terapeutaId: s.terapeutaId.toString(),
            terapeutaNombre: porId[s.terapeutaId.toString()]
              ? porId[s.terapeutaId.toString()].nombrePublico
              : '',
            mediosPago: porId[s.terapeutaId.toString()]
              ? porId[s.terapeutaId.toString()].mediosPago
              : [],
            terapeutaFoto: porId[s.terapeutaId.toString()]
              ? porId[s.terapeutaId.toString()].fotoUrl || null
              : null
          }))
        })
        return Response.json({ ok: true, servicios })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/servicios/mios' && request.method === 'GET') {
      try {
        const servicios = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return []
          const lista = await db
            .collection('servicios')
            .find({ usuarioId: usuario._id })
            .sort({ creadoEn: -1 })
            .toArray()
          return lista.map((s) => ({
            id: s._id.toString(),
            tipo: s.tipo,
            titulo: s.titulo,
            disciplina: s.disciplina,
            tipoPrecio: s.tipoPrecio,
            precio: s.precio,
            moneda: s.moneda,
            duracionMin: s.duracionMin,
            encuentros: s.encuentros,
            duracionTotalSemanas: s.duracionTotalSemanas,
            formato: s.formato,
            estado: s.estado
          }))
        })
        return Response.json({ ok: true, servicios })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (
      url.pathname.startsWith('/api/servicios/') &&
      request.method === 'DELETE'
    ) {
      try {
        const id = url.pathname.split('/')[3]
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
          const borrado = await db.collection('servicios').deleteOne({
            _id: new ObjectId(id),
            usuarioId: usuario._id
          })
          if (borrado.deletedCount === 0) {
            return { error: 'Servicio no encontrado', codigo: 404 }
          }
          return {}
        })
        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/admin/servicios' && request.method === 'GET') {
      try {
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario || usuario.email !== env.ADMIN_EMAIL) {
            return { error: 'Sin permiso', codigo: 403 }
          }
          const lista = await db
            .collection('servicios')
            .find({ estado: { $in: ['en-revision', 'aprobado'] } })
            .sort({ creadoEn: 1 })
            .toArray()
          const ids = [...new Set(lista.map((s) => s.terapeutaId.toString()))]
          const terapeutas = await db
            .collection('terapeutas')
            .find({ _id: { $in: ids.map((id) => new ObjectId(id)) } })
            .toArray()
          const porId = Object.fromEntries(
            terapeutas.map((t) => [t._id.toString(), t.nombrePublico])
          )
          return {
            servicios: lista.map((s) => ({
              id: s._id.toString(),
              estado: s.estado,
              destacadoHasta: s.destacadoHasta || null,
              tipo: s.tipo,
              titulo: s.titulo,
              descripcion: s.descripcion,
              disciplina: s.disciplina,
              modalidad: s.modalidad,
              tipoPrecio: s.tipoPrecio,
              precio: s.precio,
              moneda: s.moneda,
              duracionMin: s.duracionMin,
              encuentros: s.encuentros,
              duracionEncuentroHoras: s.duracionEncuentroHoras,
              duracionTotalSemanas: s.duracionTotalSemanas,
              formato: s.formato,
              tipoInicio: s.tipoInicio,
              fechaInicio: s.fechaInicio,
              mesPrevisto: s.mesPrevisto,
              cupoMax: s.cupoMax,
                            dias: s.dias || [],
              desde: s.desde || '',
              hasta: s.hasta || '',
              descansoMin: s.descansoMin || 0,
              diaEncuentro: s.diaEncuentro || '',
              horaEncuentro: s.horaEncuentro || '',
              terapeutaNombre: porId[s.terapeutaId.toString()] || ''
            }))
          }
        })
        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true, servicios: resultado.servicios })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (
      url.pathname.startsWith('/api/admin/servicios/') &&
      url.pathname.endsWith('/accion') &&
      request.method === 'POST'
    ) {
      try {
        const id = url.pathname.split('/')[4]
        const datos = await request.json()
        const estados = { aprobar: 'aprobado', rechazar: 'rechazado' }
        if (!estados[datos.accion] && datos.accion !== 'destacar' && datos.accion !== 'quitar-destacado') {
          return Response.json({ ok: false, error: 'Acción no válida' }, { status: 400 })
        }
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario || usuario.email !== env.ADMIN_EMAIL) {
            return { error: 'Sin permiso', codigo: 403 }
          }
          if (datos.accion === 'destacar') {
            const dias = [7, 14, 30].includes(datos.dias) ? datos.dias : 7
            const servicio = await db.collection('servicios').findOne({ _id: new ObjectId(id) })
            if (!servicio || servicio.estado !== 'aprobado') return { error: 'Solo se destacan servicios aprobados', codigo: 400 }
            const desde = servicio.destacadoHasta && new Date(servicio.destacadoHasta) > new Date()
              ? new Date(servicio.destacadoHasta) : new Date()
            const hasta = new Date(desde.getTime() + dias * 24 * 60 * 60 * 1000)
            await db.collection('servicios').updateOne(
              { _id: new ObjectId(id) },
              { $set: { destacadoHasta: hasta.toISOString() } }
            )
            return {}
          }
          if (datos.accion === 'quitar-destacado') {
            await db.collection('servicios').updateOne(
              { _id: new ObjectId(id) },
              { $set: { destacadoHasta: null } }
            )
            return {}
          }
          await db
            .collection('servicios')
            .updateOne(
              { _id: new ObjectId(id) },
              { $set: { estado: estados[datos.accion] } }
            )
          return {}
        })
        if (resultado.error) {
          return Response.json(
            { ok: false, error: resultado.error },
            { status: resultado.codigo }
          )
        }
        return Response.json({ ok: true })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }


    if (url.pathname === '/api/chat/iniciar' && request.method === 'POST') {
      try {
        const datos = await request.json()
        const texto = (datos.texto || '').trim()
        if (!texto || texto.length > 1000) {
          return Response.json({ ok: false, error: 'Escribí un mensaje de hasta 1000 caracteres' }, { status: 400 })
        }
        if (contactoExterno(texto)) {
          return Response.json({ ok: false, error: 'La coordinación es por el chat interno, sin contactos externos' }, { status: 400 })
        }
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta para chatear', codigo: 401 }
          let destino = null
          let terapeutaId = null
          if (datos.destino === 'almared') {
            destino = await db.collection('usuarios').findOne({ email: env.ADMIN_EMAIL })
          } else if (datos.terapeutaId) {
            const terapeuta = await db.collection('terapeutas').findOne({
              _id: new ObjectId(datos.terapeutaId), estado: 'aprobado'
            })
            if (terapeuta) {
              terapeutaId = terapeuta._id
              destino = await db.collection('usuarios').findOne({ _id: terapeuta.usuarioId })
            }
          }
          if (!destino) return { error: 'No se encontró a quién escribirle', codigo: 404 }
          if (destino._id.equals(usuario._id)) {
            return { error: 'No podés escribirte a vos mismo', codigo: 400 }
          }
          const clave = [usuario._id.toString(), destino._id.toString()].sort().join(':')
          let conversacion = await db.collection('conversaciones').findOne({ clave })
          if (!conversacion) {
            const nueva = {
              clave,
              tipo: datos.destino === 'almared' ? 'almared' : 'terapeuta',
              participantes: [usuario._id, destino._id],
              terapeutaId,
              noLeidos: {},
              ultimoTexto: '',
              ultimoMensajeEn: new Date(),
              creadoEn: new Date()
            }
            const insercion = await db.collection('conversaciones').insertOne(nueva)
            conversacion = { ...nueva, _id: insercion.insertedId }
          }
          await enviarMensajeChat(db, env, conversacion, usuario, texto)
          return { conversacionId: conversacion._id.toString() }
        })
        if (resultado.error) {
          return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
        }
        return Response.json({ ok: true, conversacionId: resultado.conversacionId })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname === '/api/chat' && request.method === 'GET') {
      try {
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
          const lista = await db.collection('conversaciones')
            .find({ participantes: usuario._id })
            .sort({ ultimoMensajeEn: -1 }).limit(50).toArray()
          const conversaciones = []
          for (const c of lista) {
            const otroId = c.participantes.find((id) => !id.equals(usuario._id))
            const otro = await db.collection('usuarios').findOne({ _id: otroId })
            if (!otro) continue
            const identidad = await identidadChat(db, otro, env)
            conversaciones.push({
              id: c._id.toString(),
              tipo: c.tipo,
              nombre: identidad.nombre,
              fotoUrl: identidad.fotoUrl,
              esAlmaRed: identidad.esAlmaRed,
              enLinea: identidad.esAlmaRed ? enHorarioAlmaRed() : null,
              ultimoTexto: c.ultimoTexto,
              ultimoMensajeEn: c.ultimoMensajeEn,
              noLeidos: (c.noLeidos && c.noLeidos[usuario._id.toString()]) || 0
            })
          }
          return { conversaciones }
        })
        if (resultado.error) {
          return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
        }
        return Response.json({ ok: true, conversaciones: resultado.conversaciones })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (url.pathname.startsWith('/api/chat/') && request.method === 'GET') {
      try {
        const id = url.pathname.split('/')[3]
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
          const conversacion = await db.collection('conversaciones')
            .findOne({ _id: new ObjectId(id), participantes: usuario._id })
          if (!conversacion) return { error: 'Conversación no encontrada', codigo: 404 }
          const otroId = conversacion.participantes.find((x) => !x.equals(usuario._id))
          const otro = await db.collection('usuarios').findOne({ _id: otroId })
          const identidad = await identidadChat(db, otro, env)
          const mensajes = await db.collection('mensajesChat')
            .find({ conversacionId: conversacion._id })
            .sort({ creadoEn: 1 }).limit(200).toArray()
          await db.collection('conversaciones').updateOne(
            { _id: conversacion._id },
            { $set: { ['noLeidos.' + usuario._id.toString()]: 0 } }
          )
          return {
            conversacion: {
              id: conversacion._id.toString(),
              tipo: conversacion.tipo,
              nombre: identidad.nombre,
              fotoUrl: identidad.fotoUrl,
              esAlmaRed: identidad.esAlmaRed,
              enLinea: identidad.esAlmaRed ? enHorarioAlmaRed() : null
            },
            mensajes: mensajes.map((m) => ({
              id: m._id.toString(),
              texto: m.texto,
              mio: m.autorId.equals(usuario._id),
              automatico: Boolean(m.automatico),
              creadoEn: m.creadoEn
            }))
          }
        })
        if (resultado.error) {
          return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
        }
        return Response.json({ ok: true, ...resultado })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
      }
    }

    if (
      url.pathname.startsWith('/api/chat/') &&
      url.pathname.endsWith('/mensajes') && request.method === 'POST'
    ) {
      try {
        const id = url.pathname.split('/')[3]
        const datos = await request.json()
        const texto = (datos.texto || '').trim()
        if (!texto || texto.length > 1000) {
          return Response.json({ ok: false, error: 'Escribí un mensaje de hasta 1000 caracteres' }, { status: 400 })
        }
        if (contactoExterno(texto)) {
          return Response.json({ ok: false, error: 'La coordinación es por el chat interno, sin contactos externos' }, { status: 400 })
        }
        const resultado = await conBase(env, async (db) => {
          const usuario = await usuarioDePedido(db, request)
          if (!usuario) return { error: 'Necesitás una cuenta', codigo: 401 }
          const conversacion = await db.collection('conversaciones')
            .findOne({ _id: new ObjectId(id), participantes: usuario._id })
          if (!conversacion) return { error: 'Conversación no encontrada', codigo: 404 }
          await enviarMensajeChat(db, env, conversacion, usuario, texto)
          return {}
        })
        if (resultado.error) {
          return Response.json({ ok: false, error: resultado.error }, { status: resultado.codigo })
        }
        return Response.json({ ok: true })
      } catch (error) {
        return Response.json({ ok: false, error: error.message }, { status: 500 })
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

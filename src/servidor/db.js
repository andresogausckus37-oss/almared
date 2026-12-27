import { MongoClient } from 'mongodb'

export async function conBase(env, trabajo) {
  const cliente = new MongoClient(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000
  })
  try {
    await cliente.connect()
    return await trabajo(cliente.db('almared'))
  } finally {
    await cliente.close()
  }
}

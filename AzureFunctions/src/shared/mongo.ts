import { MongoClient, Collection, Db } from 'mongodb';

/** Cached client / db handles for connection reuse across invocations. */
let client: MongoClient | null = null;
let db: Db | null = null;

/**
 * Returns the HomeBuyers database, creating the connection on first use.
 *
 * @returns {Promise<Db>} The MongoDB `HomeBuyers` database handle.
 */
async function getDb(): Promise<Db> {
  if (db) return db;
  const connectionString = process.env.ATLAS_URI ?? '';
  client = new MongoClient(connectionString);
  await client.connect();
  db = client.db('HomeBuyers');
  return db;
}

/**
 * Returns the `Registrations` collection (verification codes / TTL records).
 *
 * @returns {Promise<Collection>} The Mongo collection.
 */
export async function getRegistrationsCollection(): Promise<Collection> {
  const database = await getDb();
  const collection = database.collection('Registrations');
  await collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await collection.createIndex({ verificationId: 1 }, { unique: true });
  return collection;
}

/**
 * Returns the `RegisteredUsers` collection — the long-term store of users
 * who have completed email verification at least once.
 *
 * @returns {Promise<Collection>} The Mongo collection.
 */
export async function getRegisteredUsersCollection(): Promise<Collection> {
  const database = await getDb();
  const collection = database.collection('RegisteredUsers');
  await collection.createIndex({ email: 1 }, { unique: true });
  await collection.createIndex({ userId: 1 }, { unique: true });
  return collection;
}
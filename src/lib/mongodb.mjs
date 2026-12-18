import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/ahoy";

/** @type {MongoClient} */
export const mongoClient = globalThis.ahoyMongoClient ?? new MongoClient(uri);

if (process.env.NODE_ENV === "development") {
  globalThis.ahoyMongoClient = mongoClient;
}

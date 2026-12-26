import mongoose from "mongoose";

const DEFAULT_DB_NAME = "nebula-ai";

function hasDatabaseInUri(uri) {
  try {
    const parsed = new URL(uri);
    const dbPath = parsed.pathname.replace(/^\/+/, "");
    return dbPath.length > 0;
  } catch {
    return false;
  }
}

export function isMongoConfigured() {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());
}

export function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.warn("[db] MONGODB_URI is not set. Skipping MongoDB connection.");
    return false;
  }

  try {
    const baseOptions = {
      maxPoolSize: 5,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
      socketTimeoutMS: 45000,
      family: 4,
    };
    const options = hasDatabaseInUri(uri)
      ? baseOptions
      : { ...baseOptions, dbName: DEFAULT_DB_NAME };

    mongoose.connection.removeAllListeners("error");
    mongoose.connection.on("error", (err) => {
      console.error("[db] Runtime MongoDB error:", err.message);
    });

    await mongoose.connect(uri, options);
    await mongoose.connection.db.admin().command({ ping: 1 }).catch(() => {});
    console.log(`[db] Connected to MongoDB (${mongoose.connection.name})`);
    return true;
  } catch (err) {
    console.error("[db] MongoDB connection failed:", err.message);
    return false;
  }
}

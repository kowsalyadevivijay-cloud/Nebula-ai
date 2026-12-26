import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import admin from "firebase-admin";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const localServiceAccountPath = path.resolve(__dirname, "../../serviceAccountKey.json");

let initialized = false;
let configured = false;

function normalizeServiceAccount(raw) {
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (parsed && typeof parsed.private_key === "string") {
    parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
  }
  return parsed;
}

function loadServiceAccount() {
  const envJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (envJson) {
    return {
      source: "env",
      account: normalizeServiceAccount(envJson),
    };
  }

  if (fs.existsSync(localServiceAccountPath)) {
    const fileContent = fs.readFileSync(localServiceAccountPath, "utf8");
    return {
      source: "file",
      account: normalizeServiceAccount(fileContent),
    };
  }

  return null;
}

export function initFirebaseAdmin() {
  if (initialized) {
    return configured;
  }
  initialized = true;

  try {
    if (admin.apps.length > 0) {
      configured = true;
      return true;
    }

    const loaded = loadServiceAccount();
    if (!loaded) {
      console.warn(
        "[firebase] Neither FIREBASE_SERVICE_ACCOUNT_JSON nor server/serviceAccountKey.json found."
      );
      configured = false;
      return false;
    }

    admin.initializeApp({
      credential: admin.credential.cert(loaded.account),
    });

    configured = true;
    console.log(`[firebase] Admin SDK initialized from ${loaded.source}`);
    return true;
  } catch (err) {
    configured = false;
    console.error("[firebase] Admin SDK initialization failed:", err.message);
    return false;
  }
}

export function isFirebaseConfigured() {
  if (!initialized) {
    const envJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    return Boolean(envJson || fs.existsSync(localServiceAccountPath));
  }
  return configured;
}

export function getFirebaseAuth() {
  if (!initialized) {
    initFirebaseAdmin();
  }
  if (!configured) {
    return null;
  }
  return admin.auth();
}

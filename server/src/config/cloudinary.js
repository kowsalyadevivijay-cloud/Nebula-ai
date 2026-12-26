import { v2 as cloudinary } from "cloudinary";

let configured = false;

export function getMissingCloudinaryVars() {
  const missing = [];
  if (!process.env.CLOUDINARY_CLOUD_NAME?.trim()) missing.push("CLOUDINARY_CLOUD_NAME");
  if (!process.env.CLOUDINARY_API_KEY?.trim()) missing.push("CLOUDINARY_API_KEY");
  if (!process.env.CLOUDINARY_API_SECRET?.trim()) missing.push("CLOUDINARY_API_SECRET");
  return missing;
}

export function isCloudinaryConfigured() {
  return getMissingCloudinaryVars().length === 0;
}

export function getCloudinary() {
  const missing = getMissingCloudinaryVars();
  if (missing.length > 0) {
    const err = new Error(
      `Missing ${missing.join(", ")} in server .env configuration.`
    );
    err.statusCode = 503;
    throw err;
  }

  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
      api_key: process.env.CLOUDINARY_API_KEY.trim(),
      api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
      secure: true,
    });
    configured = true;
  }

  return cloudinary;
}

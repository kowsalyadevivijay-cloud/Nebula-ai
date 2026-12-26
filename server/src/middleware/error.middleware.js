function isDatabaseTransientError(err) {
  if (!err) return false;
  const name = String(err.name || "");
  const msg = String(err.message || "").toLowerCase();
  return (
    name.includes("MongoNetwork") ||
    name.includes("MongoServerSelection") ||
    name.includes("MongooseServerSelection") ||
    msg.includes("timed out") ||
    msg.includes("etimedout") ||
    msg.includes("buffering timed out") ||
    msg.includes("socket") && msg.includes("timeout")
  );
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (isDatabaseTransientError(err)) {
    console.error(`[db-timeout] ${req.method} ${req.originalUrl}:`, err.message);
    return res.status(503).json({
      success: false,
      retryable: true,
      message: "Database connection timed out. Please retry in a moment.",
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const message =
    statusCode >= 500 && process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err.message || "Internal server error";

  if (statusCode >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}:`, err.message);
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
}

export function notFound(req, res, _next) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err.name === "ValidationError") {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({ error: "Validation failed", details });
  }

  if (err.code === 11000) {
    const fields = Object.keys(err.keyValue ?? {});
    return res.status(409).json({
      error: "Duplicate value",
      details: fields.map((field) => `${field} already exists`),
    });
  }

  if (err.name === "CastError") {
    return res.status(400).json({
      error: `Invalid value for ${err.path}`,
    });
  }

  const statusCode = err.statusCode ?? err.status ?? 500;
  const message = statusCode >= 500 ? "Internal server error" : err.message;

  if (statusCode >= 500) {
    console.error(err);
  }

  return res.status(statusCode).json({ error: message });
}

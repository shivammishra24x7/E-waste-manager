function apiNotFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, _next) {
  console.error("[Server Error]", err);
  const status = err.statusCode || 500;
  const message =
    status >= 500
      ? "Internal server error. Please try again."
      : err.message || "Request failed.";

  res.status(status).json({
    success: false,
    message,
  });
}

module.exports = {
  apiNotFoundHandler,
  errorHandler,
};

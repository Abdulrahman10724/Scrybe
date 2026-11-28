import logger from "../utils/logger.util.js";

// One concise line per request, through the app logger so LOG_LEVEL applies:
//   GET /api/v1/workspaces/:id/tasks 200 12ms
// Path only (no query string: it can carry tokens such as ?token=...), no
// IP or user agent. Health checks log at debug so uptime probes don't
// flood production logs.
const requestLogger = (req, res, next) => {
  const started = process.hrtime.bigint();
  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    const path = (req.originalUrl || req.url || "").split("?")[0];
    const line = `${req.method} ${path} ${res.statusCode} ${ms.toFixed(0)}ms`;
    if (path === "/" || path.startsWith("/health")) logger.debug(line);
    else logger.info(line);
  });
  next();
};

export { requestLogger };

export default requestLogger;

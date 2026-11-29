const sendSuccess = (res, statusCode, message, data = null, extra = null) => {
  const payload = {
    success: true,
    message,
  };

  if (data !== null && data !== undefined) {
    payload.data = data;
  }

  // Top-level extras such as { pagination } (data keeps its existing shape).
  if (extra) Object.assign(payload, extra);

  return res.status(statusCode).json(payload);
};

const sendError = (res, statusCode, message, errors = null) => {
  const payload = {
    success: false,
    message,
  };

  if (errors) {
    payload.errors = errors;
  }

  return res.status(statusCode).json(payload);
};

export { sendSuccess, sendError };

export default {
  sendSuccess,
  sendError,
};
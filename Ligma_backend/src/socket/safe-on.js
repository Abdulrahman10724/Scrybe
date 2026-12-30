import logger from "../utils/logger.util.js";

const isPlainPayload = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

// Registers a client event handler that can never take the process down:
// anything but an object payload becomes {}, a non-function ack is ignored
// and a rejected handler is logged instead of becoming an unhandled rejection.
const safeOn = (socket, event, handler) => {
  socket.on(event, async (payload, ack) => {
    const callback = [payload, ack].find((arg) => typeof arg === "function");
    try {
      await handler(isPlainPayload(payload) ? payload : {}, callback);
    } catch (error) {
      logger.warn("socket handler failed", { event, message: error?.message });
      callback?.({ success: false, message: "Unable to process the request" });
    }
  });
};

export default safeOn;

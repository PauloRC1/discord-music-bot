type LogLevel = "INFO" | "WARN" | "ERROR" | "DEBUG";

function format(level: LogLevel, message: string) {
  const timestamp = new Date().toISOString();
  return `[${timestamp}] [${level}] ${message}`;
}

export const logger = {
  info(message: string) {
    console.log(format("INFO", message));
  },

  warn(message: string) {
    console.warn(format("WARN", message));
  },

  error(message: string, error?: unknown) {
    console.error(format("ERROR", message));

    if (error) {
      console.error(error);
    }
  },

  debug(message: string) {
    console.log(format("DEBUG", message));
  },
};

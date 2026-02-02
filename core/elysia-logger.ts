import winston from 'winston';
import { Elysia } from 'elysia';
import { runtime, createLogDir, shouldIgnorePath } from '../utils';
import { consoleFormat, fileFormat } from '../utils/formatters';
import { getMethodColor, getStatusColor, getArrowForMethod, getResponseTimeColor } from '../utils/colors';
import { resolveStatusCode, shouldLogTable } from '../utils/helpers';
import type { LoggerConfig, TsukiLogger, LogLevels, ElysiaContext, ResolveCtx } from '../types';

export function createLogger(config: LoggerConfig = {}) {
  const {
    level = runtime.env.get('NODE_ENV') === 'production' ? 'info' : 'debug',
    autoLogging = true,
    customProps,
    logErrors = true,
    ignorePaths,
  } = config;

  const logDir = createLogDir(runtime);

  const logger = winston.createLogger({
    level,
    levels: {
      error: 0,
      critical: 1,
      warning: 2,
      info: 3,
      success: 4,
      debug: 5,
      table: 6,
    } as LogLevels,
    transports: [
      new winston.transports.Console({
        format: consoleFormat,
        level: level,
      }),
      new winston.transports.File({
        filename: runtime.path.join(logDir, 'log.txt'),
        format: fileFormat,
      }),
      new winston.transports.File({
        filename: runtime.path.join(logDir, 'log.error.txt'),
        level: 'error',
        format: fileFormat,
      }),
      new winston.transports.File({
        filename: runtime.path.join(logDir, 'log.debug.txt'),
        level: 'debug',
        format: fileFormat,
      }),
    ],
  });

  const tsukiLogger = logger as TsukiLogger;

  // Helper function to stringify objects when passed as messages
  const stringifyMessage = (message: unknown): string => {
    if (typeof message === 'string') {
      return message;
    }
    if (message !== null && typeof message === 'object') {
      try {
        // Use a replacer function to handle special cases
        return JSON.stringify(message, (key, value) => {
          // Handle functions
          if (typeof value === 'function') {
            return `[Function: ${value.name || 'anonymous'}]`;
          }
          // Handle undefined (which JSON.stringify omits by default)
          if (value === undefined) {
            return '[undefined]';
          }
          // Handle symbols
          if (typeof value === 'symbol') {
            return value.toString();
          }
          return value;
        }, 2);
      } catch (error) {
        // Handle circular references or other JSON.stringify errors
        // Try to get at least some information about the object
        try {
          const keys = Object.keys(message as object);
          if (keys.length > 0) {
            return `[Object with keys: ${keys.join(', ')}]`;
          }
        } catch {
          // If we can't even get keys, just use [Object]
        }
        return '[Object]';
      }
    }
    return String(message);
  };

  tsukiLogger.success = (message: string | unknown, meta?: unknown) => {
    logger.log('success', stringifyMessage(message), meta);
  };

  tsukiLogger.critical = (message: string | unknown, meta?: unknown) => {
    logger.log('critical', stringifyMessage(message), meta);
  };

  tsukiLogger.table = (message: string, data?: unknown) => {
    if (data && typeof data === 'object') {
      if (shouldLogTable()) {
        console.log('TABLE:', message);
        console.table(data);
      }
      logger.log('table', message, { tableData: data });
    } else {
      logger.log('table', message, data);
    }
  };

  // Wrap Winston methods to handle object serialization
  const originalInfo = tsukiLogger.info.bind(tsukiLogger);
  const originalError = tsukiLogger.error.bind(tsukiLogger);
  const originalDebug = tsukiLogger.debug.bind(tsukiLogger);
  const originalWarning = (tsukiLogger as unknown as { warning: winston.LeveledLogMethod }).warning?.bind(tsukiLogger);

  tsukiLogger.info = ((message: unknown, ...meta: unknown[]) => {
    return originalInfo(stringifyMessage(message), ...meta);
  }) as winston.LeveledLogMethod;

  tsukiLogger.error = ((message: unknown, ...meta: unknown[]) => {
    return originalError(stringifyMessage(message), ...meta);
  }) as winston.LeveledLogMethod;

  tsukiLogger.debug = ((message: unknown, ...meta: unknown[]) => {
    return originalDebug(stringifyMessage(message), ...meta);
  }) as winston.LeveledLogMethod;

  if (originalWarning) {
    (tsukiLogger as unknown as { warning: winston.LeveledLogMethod }).warning = ((message: unknown, ...meta: unknown[]) => {
      return originalWarning(stringifyMessage(message), ...meta);
    }) as winston.LeveledLogMethod;
  }

  // Add warn method that calls warning
  tsukiLogger.warn = ((message: unknown, ...meta: unknown[]) => {
    return logger.log('warning', stringifyMessage(message), ...meta);
  }) as winston.LeveledLogMethod;

  return new Elysia({ name: 'logger' })
    .decorate('log', tsukiLogger)
    .derive({ as: 'scoped' }, () => ({
      startTime: performance.now(),
    }))
    .onAfterResponse({ as: 'scoped' }, (ctx) => {
      if (autoLogging === false) return;
      const shouldIgnore =
        typeof autoLogging === 'object' &&
        autoLogging.ignore?.(ctx as unknown as ElysiaContext);
      if (shouldIgnore) return;

      const responseTime = Math.round(
        performance.now() - (ctx as ElysiaContext).startTime!
      );
      const method = (ctx as ElysiaContext).request.method;
      const rawUrl = (ctx as ElysiaContext).request.url;
      let url: string;
      if (rawUrl && (rawUrl.startsWith('http://') || rawUrl.startsWith('https://'))) {
        try {
          url = new URL(rawUrl).pathname;
        } catch {
          url = (ctx as ElysiaContext).path || '/';
        }
      } else {
        url = (ctx as ElysiaContext).path || rawUrl || '/';
      }

      // Check if path should be ignored based on ignorePaths config
      if (shouldIgnorePath(url, ignorePaths)) {
        return;
      }

      const statusCode = resolveStatusCode(ctx as ResolveCtx, 200, 500);

      if ((ctx as ElysiaContext).error || statusCode >= 400) {
        return;
      }

      const methodColor = getMethodColor(method);
      const statusColor = getStatusColor(statusCode);

      if (level === 'info') {
        const arrow = getArrowForMethod(method);
        const simpleLogMessage = `${methodColor} ${arrow} ${statusColor} ${url}`;
        if (statusCode >= 400) {
          tsukiLogger.error(simpleLogMessage);
        } else {
          tsukiLogger.info(simpleLogMessage);
        }
      } else {
        const timeColor = getResponseTimeColor(responseTime);
        const logMessage = `${methodColor} ${url} ${statusColor} ${timeColor}`;
        if (statusCode >= 400) {
          tsukiLogger.error(logMessage, {
            type: 'http_request',
            method,
            url,
            statusCode,
            responseTime,
          });
        } else {
          tsukiLogger.info(logMessage, {
            type: 'http_request',
            method,
            url,
            statusCode,
            responseTime,
          });
        }
        const additionalProps = customProps
          ? customProps(ctx as unknown as ElysiaContext)
          : {};
        if (additionalProps && Object.keys(additionalProps).length > 0) {
          tsukiLogger.debug('Request context', additionalProps);
        }
      }
    })
    .onError({ as: 'scoped' }, (ctx) => {
      if (!logErrors) return;

      const responseTime = Math.round(
        performance.now() - (ctx as ElysiaContext).startTime!
      );
      const method = (ctx as ElysiaContext).request.method;
      const rawUrl = (ctx as ElysiaContext).request.url;
      let url: string;
      if (rawUrl && (rawUrl.startsWith('http://') || rawUrl.startsWith('https://'))) {
        try {
          url = new URL(rawUrl).pathname;
        } catch {
          url = (ctx as ElysiaContext).path || '/';
        }
      } else {
        url = (ctx as ElysiaContext).path || rawUrl || '/';
      }

      // Check if path should be ignored based on ignorePaths config
      if (shouldIgnorePath(url, ignorePaths)) {
        return;
      }

      const statusCode = resolveStatusCode(ctx as ResolveCtx, 200, 500, true);

      try {
        (ctx as ElysiaContext).set!.status = statusCode;
      } catch {}

      const methodColor = getMethodColor(method);
      const statusColor = getStatusColor(statusCode);

      if (level === 'info') {
        const arrow = getArrowForMethod(method);
        const simpleLogMessage = `${methodColor} ${arrow} ${statusColor} ${url}`;
        tsukiLogger.error(simpleLogMessage);
      } else {
        const timeColor = getResponseTimeColor(responseTime);
        const logMessage = `${methodColor} ${url} ${statusColor} ${timeColor}`;
        const additionalProps = customProps
          ? customProps(ctx as unknown as ElysiaContext)
          : {};
        tsukiLogger.error(logMessage, {
          type: 'http_error',
          method,
          url,
          statusCode,
          responseTime,
          error:
            (ctx as ElysiaContext).error?.message ??
            'Unknown error',
          stack: (ctx as ElysiaContext).error?.stack,
          ...additionalProps,
        });
      }
    });
}

winston.addColors({
  error: 'red',
  critical: 'magenta',
  warning: 'yellow',
  info: 'blue',
  success: 'green',
  debug: 'cyan',
  table: 'white',
});

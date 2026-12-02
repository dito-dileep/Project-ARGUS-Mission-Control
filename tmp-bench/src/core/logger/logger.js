/**
 * Logger — centralized, structured logging for every ARGUS subsystem.
 *
 * The logger publishes every entry on the bus (`logger:entry`) so any
 * future diagnostics overlay, file sink, or telemetry stream can
 * subscribe without coupling to this class.
 *
 * `Logger` instances are created by the `CoreEngine`. Modules should
 * obtain their own scoped logger through `core.getLogger(source)`
 * rather than constructing one directly.
 */
import { asEventName } from '../ids';
let __logCounter = 0;
function nextLogId() {
    __logCounter += 1;
    return `log${__logCounter.toString(36)}`;
}
export class Logger {
    source;
    bus;
    sinks = [];
    counters = {
        debug: 0,
        info: 0,
        warning: 0,
        error: 0,
        success: 0,
    };
    constructor(source, bus) {
        this.source = source;
        this.bus = bus;
    }
    // --------------------------------------------------------------------------
    // Level-specific helpers
    // --------------------------------------------------------------------------
    debug(message, context) {
        this.emit('debug', message, context);
    }
    info(message, context) {
        this.emit('info', message, context);
    }
    warning(message, context) {
        this.emit('warning', message, context);
    }
    error(message, context) {
        this.emit('error', message, context);
    }
    success(message, context) {
        this.emit('success', message, context);
    }
    // --------------------------------------------------------------------------
    // Sinks
    // --------------------------------------------------------------------------
    /**
     * Register a sink. Sinks run in registration order. Throwing from
     * a sink does not stop later sinks.
     */
    addSink(sink) {
        this.sinks.push(sink);
        return () => {
            const idx = this.sinks.indexOf(sink);
            if (idx >= 0)
                this.sinks.splice(idx, 1);
        };
    }
    /** Convenience: install the default console sink. */
    installConsoleSink() {
        return this.addSink(defaultConsoleSink);
    }
    // --------------------------------------------------------------------------
    // Introspection
    // --------------------------------------------------------------------------
    /** Return running totals per log level. */
    getCounters() {
        return { ...this.counters };
    }
    /** Source identifier this logger was created with. */
    getSource() {
        return this.source;
    }
    /**
     * Build a child logger that prefixes `childSource` to the parent
     * source (`parent.child`). The child shares the parent's sinks
     * and bus; only the source tag differs.
     */
    createChild(childSource) {
        return new Logger(`${this.source}.${childSource}`, this.bus);
    }
    // --------------------------------------------------------------------------
    // Internals
    // --------------------------------------------------------------------------
    emit(level, message, context) {
        this.counters[level] += 1;
        const entry = {
            id: nextLogId(),
            timestamp: Date.now(),
            level,
            source: this.source,
            message,
            ...(context ? { context } : {}),
        };
        for (const sink of this.sinks) {
            try {
                sink(entry);
            }
            catch {
                /* swallow sink errors to keep logging robust */
            }
        }
        if (this.bus) {
            try {
                this.bus.publish(asEventName('logger:entry'), entry);
            }
            catch {
                /* bus publishing must not throw */
            }
        }
    }
}
// --------------------------------------------------------------------------
// Default console sink — maps each level to the matching console method.
// --------------------------------------------------------------------------
const LEVEL_FORMATTERS = {
    debug: (s) => `[debug] ${s}`,
    info: (s) => `[info]  ${s}`,
    warning: (s) => `[warn]  ${s}`,
    error: (s) => `[error] ${s}`,
    success: (s) => `[ ok ]  ${s}`,
};
const LEVEL_METHODS = {
    debug: 'debug',
    info: 'info',
    warning: 'warn',
    error: 'error',
    success: 'log',
};
export function defaultConsoleSink(entry) {
    const line = `${new Date(entry.timestamp).toISOString()} ${LEVEL_FORMATTERS[entry.level](entry.source)} ${entry.message}`;
    const method = LEVEL_METHODS[entry.level];
    if (entry.context && Object.keys(entry.context).length > 0) {
        console[method](line, entry.context);
    }
    else {
        console[method](line);
    }
}

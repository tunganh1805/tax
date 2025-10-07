// Logger utility for frontend
class Logger {
    constructor() {
        this.logLevel = process.env.NODE_ENV === 'production' ? 'warn' : 'debug';
        this.logLevels = {
            error: 0,
            warn: 1,
            info: 2,
            debug: 3
        };
    }

    shouldLog(level) {
        return this.logLevels[level] <= this.logLevels[this.logLevel];
    }

    formatMessage(level, message, data = null) {
        const timestamp = new Date().toISOString();
        const logEntry = {
            timestamp,
            level,
            message,
            data,
            url: window.location.href,
            userAgent: navigator.userAgent
        };
        return logEntry;
    }

    async sendToServer(logEntry) {
        try {
            await fetch('/api/logs', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(logEntry)
            });
        } catch (error) {
            // Fallback to console if server logging fails
            console.error('Failed to send log to server:', error);
        }
    }

    error(message, data = null) {
        if (!this.shouldLog('error')) return;
        
        const logEntry = this.formatMessage('error', message, data);
        
        // Console output
        console.error(`[ERROR] ${message}`, data);
        
        // Send to server
        this.sendToServer(logEntry);
    }

    warn(message, data = null) {
        if (!this.shouldLog('warn')) return;
        
        const logEntry = this.formatMessage('warn', message, data);
        
        // Console output
        console.warn(`[WARN] ${message}`, data);
        
        // Send to server
        this.sendToServer(logEntry);
    }

    info(message, data = null) {
        if (!this.shouldLog('info')) return;
        
        const logEntry = this.formatMessage('info', message, data);
        
        // Console output
        console.info(`[INFO] ${message}`, data);
        
        // Send to server
        this.sendToServer(logEntry);
    }

    debug(message, data = null) {
        if (!this.shouldLog('debug')) return;
        
        const logEntry = this.formatMessage('debug', message, data);
        
        // Console output
        console.debug(`[DEBUG] ${message}`, data);
        
        // Send to server
        this.sendToServer(logEntry);
    }

    // Specialized logging methods
    logUserActivity(action, details = null) {
        this.info(`User activity: ${action}`, details);
    }

    logApiCall(endpoint, method, response, error = null) {
        if (error) {
            this.error(`API call failed: ${method} ${endpoint}`, { error: error.message, response });
        } else {
            this.debug(`API call: ${method} ${endpoint}`, response);
        }
    }

    logNavigation(from, to) {
        this.debug(`Navigation: ${from} -> ${to}`);
    }

    logError(error, context = null) {
        this.error(`Application error: ${error.message}`, {
            context,
            stack: error.stack,
            name: error.name
        });
    }
}

// Create singleton instance
const logger = new Logger();

// Export for use in components
export default logger;

// Export individual methods for convenience
export const { error, warn, info, debug, logUserActivity, logApiCall, logNavigation, logError } = logger; 
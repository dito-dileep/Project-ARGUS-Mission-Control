/**
 * EventBus — strongly-typed publish/subscribe backbone of the ARGUS core.
 *
 * Every subsystem communicates exclusively through this bus. Subscribers
 * receive typed payloads per event; a wildcard subscription receives all
 * events with looser typing.
 *
 * Listener errors are caught and re-published as `event-bus:listener-error`
 * events so a single bad subscriber cannot take down the system.
 */
import { WILDCARD_EVENT, asEventName } from '../ids';
let __listenerCounter = 0;
function nextListenerId() {
    __listenerCounter += 1;
    return `l${__listenerCounter.toString(36)}`;
}
export class EventBus {
    listeners = new Map();
    wildcardListeners = new Set();
    cleared = false;
    /** Number of currently registered listeners (typed + wildcard). */
    listenerCount() {
        let n = this.wildcardListeners.size;
        for (const set of this.listeners.values()) {
            n += set.size;
        }
        return n;
    }
    /**
     * Subscribe to a specific event. The returned `Subscription` can be
     * passed to `unsubscribe` to detach.
     *
     * Accepts either a literal event name from the typed `M` map or the
     * `WILDCARD_EVENT` constant for catch-all subscription.
     */
    subscribe(name, listener) {
        this.assertAlive();
        if (name === WILDCARD_EVENT) {
            return this.subscribeAll(listener);
        }
        const eventName = asEventName(name);
        const entry = {
            id: nextListenerId(),
            fn: (_e, payload) => listener(...payload),
            once: false,
        };
        this.bucketFor(eventName).add(entry);
        return { id: entry.id };
    }
    /**
     * Subscribe to every event published on the bus. The listener
     * receives the event name followed by the published payload.
     */
    subscribeAll(listener) {
        this.assertAlive();
        const entry = {
            id: nextListenerId(),
            fn: (e, payload) => listener(e, payload),
            once: false,
        };
        this.wildcardListeners.add(entry);
        return { id: entry.id };
    }
    /**
     * Subscribe to an event for a single delivery. Auto-unsubscribes
     * after the first matching publish.
     */
    once(name, listener) {
        this.assertAlive();
        if (name === WILDCARD_EVENT) {
            const sub = this.subscribeAll(listener);
            // Mark the underlying entry as once — we need a new helper.
            for (const entry of this.wildcardListeners) {
                if (entry.id === sub.id) {
                    entry.once = true;
                    break;
                }
            }
            return sub;
        }
        const eventName = asEventName(name);
        const entry = {
            id: nextListenerId(),
            fn: (_e, payload) => listener(...payload),
            once: true,
        };
        this.bucketFor(eventName).add(entry);
        return { id: entry.id };
    }
    /**
     * Detach a subscription previously returned by `subscribe`,
     * `subscribeAll`, or `once`. Safe to call multiple times.
     */
    unsubscribe(subscription) {
        for (const set of this.listeners.values()) {
            for (const entry of set) {
                if (entry.id === subscription.id) {
                    set.delete(entry);
                    return;
                }
            }
        }
        for (const entry of this.wildcardListeners) {
            if (entry.id === subscription.id) {
                this.wildcardListeners.delete(entry);
                return;
            }
        }
    }
    /**
     * Publish an event synchronously to all matching subscribers
     * and to every wildcard listener.
     *
     * Listener errors do not propagate; they are caught and republished
     * as `event-bus:listener-error` events so other listeners continue.
     */
    publish(name, ...args) {
        if (this.cleared)
            return;
        const eventName = asEventName(name);
        const payload = args;
        // Snapshot to allow mutation during dispatch.
        const typed = this.listeners.get(eventName);
        const snapshot = typed ? Array.from(typed) : [];
        for (const entry of snapshot) {
            if (entry.once)
                typed?.delete(entry);
            this.deliver(entry, eventName, payload);
        }
        const wildcardSnapshot = Array.from(this.wildcardListeners);
        for (const entry of wildcardSnapshot) {
            if (entry.once)
                this.wildcardListeners.delete(entry);
            this.deliver(entry, eventName, payload);
        }
    }
    /** Remove every listener. Idempotent. */
    clear() {
        this.listeners.clear();
        this.wildcardListeners.clear();
        this.cleared = true;
    }
    // --------------------------------------------------------------------------
    // Internals
    // --------------------------------------------------------------------------
    bucketFor(eventName) {
        let bucket = this.listeners.get(eventName);
        if (!bucket) {
            bucket = new Set();
            this.listeners.set(eventName, bucket);
        }
        return bucket;
    }
    deliver(entry, eventName, payload) {
        try {
            entry.fn(eventName, payload);
        }
        catch (error) {
            // Re-emit on a dedicated error channel so other listeners continue.
            const errorPayload = [
                eventName,
                entry.id,
                error,
            ];
            if (!this.cleared && eventName !== ERROR_EVENT_NAME) {
                const errorListeners = this.listeners.get(ERROR_EVENT_NAME);
                if (errorListeners) {
                    for (const errEntry of Array.from(errorListeners)) {
                        try {
                            errEntry.fn(ERROR_EVENT_NAME, errorPayload);
                        }
                        catch {
                            /* swallow nested failures to keep the bus alive */
                        }
                    }
                }
            }
        }
    }
    assertAlive() {
        if (this.cleared) {
            throw new Error('EventBus: cannot subscribe on a cleared bus.');
        }
    }
}
const ERROR_EVENT_NAME = asEventName('event-bus:listener-error');
/**
 * Convenience constant — wildcard event listener in wildcard payloads.
 * Not exported through the public barrel; internal use only.
 */
export const LISTENER_ERROR_EVENT = ERROR_EVENT_NAME;

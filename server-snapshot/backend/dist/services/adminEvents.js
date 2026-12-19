"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emitAdminEvent = emitAdminEvent;
exports.getAdminEventsSince = getAdminEventsSince;
exports.subscribeAdminEvents = subscribeAdminEvents;
const EventEmitter = require("events");

const bus = new EventEmitter();
bus.setMaxListeners(100);
const recentEvents = [];
let seq = 1;

/**
 * Emit an instant admin notification event (new_resident | new_payment | new_partner).
 */
function emitAdminEvent(type, title, body, meta = {}) {
    const evt = {
        id: seq++,
        type,
        title,
        body,
        meta,
        createdAt: new Date().toISOString()
    };
    recentEvents.push(evt);
    if (recentEvents.length > 100) {
        recentEvents.shift();
    }
    bus.emit("event", evt);
    return evt;
}

function getAdminEventsSince(sinceId = 0) {
    const s = Number(sinceId) || 0;
    return recentEvents.filter(e => e.id > s);
}

function subscribeAdminEvents(listener) {
    bus.on("event", listener);
    return () => bus.off("event", listener);
}

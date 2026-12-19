"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.decodeDataUrl = decodeDataUrl;
/**
 * Robustly decode a base64 data URL (or a bare base64 string) into a Buffer.
 *
 * The previous inline regex `/^data:([A-Za-z-+\/]+);base64,(.+)$/` excluded
 * digits from the MIME group, so common types like `video/mp4` or `video/3gpp`
 * failed to match and fell through to decoding the ENTIRE data URL (prefix
 * included) as base64 — corrupting the bytes at the start of the file. That
 * made uploaded videos unplayable in Telegram broadcasts.
 *
 * This parser handles any MIME (digits, `+`, `-`, `.`), optional `;charset`,
 * `;base64`, and percent-encoded non-base64 payloads.
 */
function decodeDataUrl(input) {
    if (typeof input !== 'string' || input.length === 0) {
        return { buffer: Buffer.alloc(0), mime: '' };
    }
    if (input.startsWith('data:')) {
        const commaIdx = input.indexOf(',');
        if (commaIdx >= 0) {
            const header = input.slice(5, commaIdx); // between "data:" and ","
            const payload = input.slice(commaIdx + 1);
            const semiIdx = header.indexOf(';');
            const mime = (semiIdx >= 0 ? header.slice(0, semiIdx) : header).trim();
            const isBase64 = semiIdx < 0 || /;base64(;|$)/i.test(header.slice(semiIdx));
            if (isBase64) {
                return { buffer: Buffer.from(payload, 'base64'), mime };
            }
            // Percent-encoded (non-base64) data URL.
            try {
                return { buffer: Buffer.from(decodeURIComponent(payload), 'utf8'), mime };
            }
            catch {
                return { buffer: Buffer.from(payload, 'utf8'), mime };
            }
        }
    }
    // Bare base64 string with no data URL prefix.
    return { buffer: Buffer.from(input, 'base64'), mime: '' };
}

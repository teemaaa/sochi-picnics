"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.compressVideoFile = compressVideoFile;
exports.extractVideoPoster = extractVideoPoster;
exports.compressWithFfmpeg = compressWithFfmpeg;
const child_process_1 = require("child_process");
const util_1 = require("util");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const os_1 = __importDefault(require("os"));
const execAsync = (0, util_1.promisify)(child_process_1.exec);
/**
 * Compress an on-disk video into a browser/Telegram-playable H.264 file.
 * Caps the long side at 1280px (portrait videos are capped by height, not width),
 * forces yuv420p and adds +faststart so the file starts playing before it is fully downloaded.
 * Returns true when the output file was produced.
 */
async function compressVideoFile(inputPath, outputPath) {
    // landscape -> limit width, portrait -> limit height; "-2" keeps dimensions even (required by yuv420p)
    const vf = "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))'";
    const cmd = `ffmpeg -y -i "${inputPath}" -vf "${vf}" -c:v libx264 -crf 28 -preset fast ` +
        `-pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "${outputPath}"`;
    try {
        await execAsync(cmd, { timeout: 180000 });
        return fs_1.default.existsSync(outputPath) && fs_1.default.statSync(outputPath).size > 0;
    }
    catch (err) {
        console.warn(`[ffmpeg] video compression failed: ${err?.message || err}`);
        return false;
    }
}
/**
 * Extract a single frame as a JPEG poster so the album shows a real picture instead of a black box.
 * Tries ~1 second in, falls back to the very first frame for short clips.
 */
async function extractVideoPoster(videoPath, posterPath, atSecond = 1) {
    const attempts = [`-ss ${atSecond}`, '-ss 0'];
    for (const seek of attempts) {
        const cmd = `ffmpeg -y ${seek} -i "${videoPath}" -vf "scale='min(720,iw)':-2" -frames:v 1 -q:v 4 "${posterPath}"`;
        try {
            await execAsync(cmd, { timeout: 30000 });
            if (fs_1.default.existsSync(posterPath) && fs_1.default.statSync(posterPath).size > 0)
                return true;
        }
        catch (err) {
            console.warn(`[ffmpeg] poster extraction (${seek}) failed: ${err?.message || err}`);
        }
    }
    return false;
}
/**
 * Compress images or videos using ffmpeg on the server.
 * Handles downscaling, bitrate control, and format normalization.
 */
async function compressWithFfmpeg(buffer, mediaType) {
    const tmpDir = os_1.default.tmpdir();
    const timestamp = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const inputExt = mediaType === 'video' ? 'mp4' : 'jpg';
    const outputExt = mediaType === 'video' ? 'mp4' : 'jpg';
    const inputPath = path_1.default.join(tmpDir, `broadcast_in_${timestamp}.${inputExt}`);
    const outputPath = path_1.default.join(tmpDir, `broadcast_out_${timestamp}.${outputExt}`);
    try {
        fs_1.default.writeFileSync(inputPath, buffer);
        let cmd = '';
        if (mediaType === 'photo') {
            // Downscale to max 1920px preserving aspect ratio, quality 3 (high visual quality, compact file size)
            cmd = `ffmpeg -y -i "${inputPath}" -vf "scale='min(1920,iw)':-2" -q:v 3 "${outputPath}"`;
        }
        else {
            // Fast video compression: max 1280px width, H.264, CRF 26, fast preset, AAC 128k, faststart for streaming
            cmd = `ffmpeg -y -i "${inputPath}" -vf "scale='min(1280,iw)':-2" -c:v libx264 -crf 26 -preset fast -c:a aac -b:a 128k -movflags +faststart "${outputPath}"`;
        }
        console.log(`[ffmpeg] Running media compression: ${cmd}`);
        await execAsync(cmd, { timeout: 45000 });
        if (fs_1.default.existsSync(outputPath)) {
            const outputBuffer = fs_1.default.readFileSync(outputPath);
            console.log(`[ffmpeg] Successfully compressed ${mediaType}: ${(buffer.length / 1024 / 1024).toFixed(2)} MB -> ${(outputBuffer.length / 1024 / 1024).toFixed(2)} MB`);
            return outputBuffer;
        }
        else {
            console.warn('[ffmpeg] Output file not found, falling back to original buffer');
            return buffer;
        }
    }
    catch (err) {
        console.warn(`[ffmpeg] Compression failed, falling back to original buffer: ${err?.message || err}`);
        return buffer;
    }
    finally {
        try {
            if (fs_1.default.existsSync(inputPath))
                fs_1.default.unlinkSync(inputPath);
            if (fs_1.default.existsSync(outputPath))
                fs_1.default.unlinkSync(outputPath);
        }
        catch { }
    }
}

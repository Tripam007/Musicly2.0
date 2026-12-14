"use strict";
/**
 * Musicly Firebase Cloud Functions (2nd Gen)
 *
 * Unified Hybrid Voice AI Pipeline:
 * 1. transcribeMusiclyCommand -> Google Cloud STT & ElevenLabs Scribe STT
 * 2. generateMusiclyVoice -> Google Cloud TTS & ElevenLabs TTS
 * 3. getConversationalAgentSignedUrl -> ElevenLabs Conversational AI Agent
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.onSongRequestApproved = exports.interpretMusiclyCommand = exports.getConversationalAgentSignedUrl = exports.generateMusiclyVoice = exports.transcribeMusiclyCommand = void 0;
const https_1 = require("firebase-functions/v2/https");
const firestore_1 = require("firebase-functions/v2/firestore");
const params_1 = require("firebase-functions/params");
const app_1 = require("firebase-admin/app");
const transcribeCommand_1 = require("./voice/transcribeCommand");
const generateVoiceResponse_1 = require("./voice/generateVoiceResponse");
const getConversationalAgentSignedUrl_1 = require("./voice/getConversationalAgentSignedUrl");
const sendSongRequestEmail_1 = require("./notifications/sendSongRequestEmail");
// Initialize Admin SDK once
if ((0, app_1.getApps)().length === 0) {
    (0, app_1.initializeApp)();
}
// Define server-side secrets
const elevenLabsApiKey = (0, params_1.defineSecret)('ELEVENLABS_API_KEY');
const geminiApiKey = (0, params_1.defineSecret)('GEMINI_API_KEY');
/**
 * Callable Function: transcribeMusiclyCommand
 * Supports Google Cloud Speech-to-Text & ElevenLabs Scribe STT
 */
exports.transcribeMusiclyCommand = (0, https_1.onCall)({
    cors: true,
    region: 'us-central1',
    secrets: [elevenLabsApiKey],
    maxInstances: 10,
    timeoutSeconds: 30,
}, async (request) => {
    let secretValue;
    try {
        secretValue = elevenLabsApiKey.value();
    }
    catch {
        secretValue = process.env.ELEVENLABS_API_KEY;
    }
    return (0, transcribeCommand_1.handleTranscribeCommand)(request, secretValue);
});
/**
 * Callable Function: generateMusiclyVoice
 * Supports Google Cloud Text-to-Speech & ElevenLabs TTS with in-memory caching
 */
exports.generateMusiclyVoice = (0, https_1.onCall)({
    cors: true,
    region: 'us-central1',
    secrets: [elevenLabsApiKey],
    maxInstances: 10,
    timeoutSeconds: 20,
}, async (request) => {
    let secretValue;
    try {
        secretValue = elevenLabsApiKey.value();
    }
    catch {
        secretValue = process.env.ELEVENLABS_API_KEY;
    }
    return (0, generateVoiceResponse_1.handleGenerateVoiceResponse)(request, secretValue);
});
/**
 * Callable Function: getConversationalAgentSignedUrl
 * Obtains temporary authenticated signed URLs for ElevenLabs Conversational AI
 */
exports.getConversationalAgentSignedUrl = (0, https_1.onCall)({
    cors: true,
    region: 'us-central1',
    secrets: [elevenLabsApiKey],
    maxInstances: 10,
    timeoutSeconds: 15,
}, async (request) => {
    let secretValue;
    try {
        secretValue = elevenLabsApiKey.value();
    }
    catch {
        secretValue = process.env.ELEVENLABS_API_KEY;
    }
    return (0, getConversationalAgentSignedUrl_1.handleGetConversationalAgentSignedUrl)(request, secretValue);
});
/**
 * Callable Function: interpretMusiclyCommand
 * Interprets natural-language voice commands into structured Musicly actions via Google Gemini.
 */
exports.interpretMusiclyCommand = (0, https_1.onCall)({
    cors: true,
    region: 'us-central1',
    secrets: [geminiApiKey],
    maxInstances: 10,
    timeoutSeconds: 15,
}, async (request) => {
    const { transcript, systemPrompt, responseSchema } = request.data || {};
    if (!transcript || typeof transcript !== 'string') {
        return { actions: [], spokenText: "Didn't catch that." };
    }
    let keyValue;
    try {
        keyValue = geminiApiKey.value();
    }
    catch {
        keyValue = process.env.GEMINI_API_KEY;
    }
    if (!keyValue) {
        return { actions: [], error: 'GEMINI_API_KEY not configured' };
    }
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(keyValue)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            systemInstruction: { parts: [{ text: String(systemPrompt || '') }] },
            contents: [{ role: 'user', parts: [{ text: transcript }] }],
            generationConfig: {
                temperature: 0.2,
                responseMimeType: 'application/json',
                ...(responseSchema ? { responseSchema } : {}),
            },
        }),
    });
    if (!res.ok) {
        return { actions: [], error: `Gemini HTTP ${res.status}` };
    }
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
        return { actions: [], error: 'Empty Gemini response' };
    }
    return JSON.parse(rawText);
});
/**
 * Firestore Trigger: onSongRequestApproved
 * Sends an email notification to the requester when their song request is approved
 * (either newly uploaded or marked as already uploaded).
 */
exports.onSongRequestApproved = (0, firestore_1.onDocumentUpdated)({
    document: 'song_requests/{requestId}',
    region: 'us-central1',
    maxInstances: 10,
}, async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after)
        return;
    const becameApproved = before.status !== 'approved' && after.status === 'approved';
    if (!becameApproved)
        return;
    // Avoid duplicate sends if already processed
    if (after.emailNotificationStatus === 'sent')
        return;
    const result = await (0, sendSongRequestEmail_1.sendSongRequestFulfilledEmail)(after);
    console.log('[onSongRequestApproved]', event.params.requestId, result);
    try {
        await event.data?.after.ref.update({
            emailNotificationStatus: result.status,
            emailNotifiedAt: Date.now(),
            ...(result.error ? { emailNotificationError: result.error } : {}),
        });
    }
    catch (err) {
        console.warn('Failed to update emailNotificationStatus:', err);
    }
});
//# sourceMappingURL=index.js.map
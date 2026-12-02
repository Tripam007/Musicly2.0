/**
 * GeminiVoiceAgent.js
 *
 * Universal Google Gemini NLU interpreter for the Musicly Voice AI Agent.
 * Translates ANY natural-language user request (single or multi-step commands,
 * mood requests, app navigation, lighting/ambience tweaks, or questions) into
 * structured MusiclyActionRegistry actions using Gemini Structured Output.
 *
 * Supports:
 * 1. Direct browser Gemini API via user-supplied or Vite env key (VITE_GEMINI_API_KEY)
 * 2. Secure Firebase Cloud Function (`interpretMusiclyCommand`) when available
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';
import { getCustomGeminiApiKey } from '../utils/voiceRegistryDB.js';
import { MUSICLY_ACTIONS } from './voiceConfig.js';
import { filterAndRankTracks } from '../utils/fuzzySearch.js';
import { VoiceCommandParser } from './VoiceCommandParser.js';

const GEMINI_MODEL = 'gemini-2.5-flash';

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    actions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          action: { type: 'STRING' },
          query: { type: 'STRING' },
          sceneId: { type: 'STRING' },
          genre: { type: 'STRING' },
          language: { type: 'STRING' },
          mood: { type: 'STRING' },
          sound: { type: 'STRING' },
          enabled: { type: 'BOOLEAN' },
          value: { type: 'NUMBER' },
          direction: { type: 'STRING' },
          seconds: { type: 'NUMBER' },
          answer: { type: 'STRING' },
        },
        required: ['action'],
      },
    },
    spokenText: { type: 'STRING' },
  },
  required: ['actions', 'spokenText'],
};

function buildSystemPrompt(context = {}) {
  const currentTrackStr = context.currentTrack
    ? `"${context.currentTrack.title}" by ${context.currentTrack.artist || 'Unknown'} (${context.isPlaying ? 'playing' : 'paused'})`
    : 'None';
  const sceneIds = (context.allScenes || []).map(s => `${s.id} (${s.name})`).join(', ')
    || 'cozy_bedroom, minimal_studio, vinyl, afterglow, vibe_carousel, peace, retro, lofi, chill_sleep, ghazals, country, velocity';
  const playlistNames = [...(context.publicPlaylists || []), ...(context.userPlaylists || [])]
    .map(p => p.name || p.title)
    .filter(Boolean)
    .slice(0, 15)
    .join(', ');

  return `You are Musicly AI, the universal in-app voice assistant for Musicly (an interactive music & ambient sanctuary web app).
Convert ANY user demand into one or more executable actions from the allowed action list, plus a brief natural spokenText (max 18 words).

CURRENT STATE:
- Track: ${currentTrackStr}
- Volume: ${Math.round((context.volume ?? 0.85) * 100)}%
- Scene: ${context.currentScene?.id || 'cozy_bedroom'} (${context.currentScene?.name || 'Cozy Bedroom'})
- Genre filter: ${context.selectedGenre || 'All'}
- Available scenes: ${sceneIds}
- Ambient channels: rain, thunder, cafe, fire, vinyl, keyboard, bugs
- Playlists: ${playlistNames || 'Refreshment, Late Night, Chill'}

ALLOWED ACTIONS & PARAMS:
- PLAY, PAUSE, TOGGLE_PLAY, STOP, NEXT_TRACK, PREVIOUS_TRACK, REPLAY, WHAT_IS_PLAYING
- SEEK (direction: "forward"|"backward", seconds: number)
- SET_VOLUME (value: 0-100), VOLUME_UP, VOLUME_DOWN, MUTE, UNMUTE
- TOGGLE_SHUFFLE, SHUFFLE_ON, SHUFFLE_OFF, TOGGLE_REPEAT, REPEAT_ONE, REPEAT_ALL, REPEAT_OFF
- LIKE, UNLIKE, ADD_TO_PLAYLIST, PLAY_LIKED_SONGS
- PLAY_SPECIFIC_SONG (query: song or artist name), SEARCH (query: search text), QUEUE_TRACK (query: song name), CLEAR_QUEUE, PLAY_RANDOM, PLAY_MOOD (mood: chill|relax|sleep|focus|study|sad|happy|energetic|workout|romantic|night)
- CHANGE_SCENE (sceneId or query), NEXT_SCENE, OPEN_SCENE_SELECTOR
- PLAY_GENRE (genre: Pop|Lo-Fi|Chill/Sleep|Focus|Electronic|Indie|Rock|Classical|Jazz|Bollywood|Ghazals|Country|All)
- PLAY_LANGUAGE (language: English|Hindi|Bengali|Other|All)
- PLAY_PLAYLIST (query: playlist name)
- TOGGLE_AMBIENCE, AMBIENCE_ON, AMBIENCE_OFF, SET_AMBIENT_SOUND (sound: rain|thunder|cafe|fire|vinyl|keyboard|bugs, enabled: boolean, value: 0-1), OPEN_AMBIENT_MIXER
- SET_BRIGHTNESS (value: 0.25-1.15 or 25-115, or direction: "up"|"down"), TOGGLE_LAMP
- OPEN_HOME, OPEN_LIBRARY, OPEN_ABOUT_US, OPEN_SETTINGS, OPEN_AUDIO_SETTINGS, OPEN_SHORTCUTS, OPEN_COMMAND_PALETTE, OPEN_UPLOAD, OPEN_FEEDBACK, OPEN_COFFEE, REQUEST_SONG, CLOSE_MODALS
- TOGGLE_AIR_CONTROLS (enabled?: boolean), OPEN_AIR_CONTROLS_SETTINGS
- AUTH_SIGN_IN, AUTH_SIGN_OUT, VOICE_OFF
- GENERAL_ANSWER (answer: concise helpful reply when user asks a question or wants info without changing state)

RULES:
1. Always return valid JSON matching the schema with at least 1 action.
2. For multi-part requests ("dim the lights, turn on rain, and play something chill"), return multiple actions in order.
3. For questions ("who sings this?", "what can you do?"), use GENERAL_ANSWER (or WHAT_IS_PLAYING) with a direct, friendly answer.`;
}

function hydrateActionParams(rawAction, context = {}) {
  const actionName = String(rawAction?.action || '').trim();
  const validActions = new Set(Object.values(MUSICLY_ACTIONS));
  const action = validActions.has(actionName) ? actionName : MUSICLY_ACTIONS.GENERAL_ANSWER;
  const params = { ...rawAction };
  delete params.action;

  // Normalize brightness or volume if Gemini returned percentage vs 0-1
  if (action === MUSICLY_ACTIONS.SET_VOLUME && typeof params.value === 'number' && params.value <= 1 && params.value > 0) {
    params.value = Math.round(params.value * 100);
  }

  // Resolve PLAY_SPECIFIC_SONG / QUEUE_TRACK query against actual catalog
  if ((action === MUSICLY_ACTIONS.PLAY_SPECIFIC_SONG || action === MUSICLY_ACTIONS.QUEUE_TRACK) && params.query && Array.isArray(context.allTracks)) {
    const ranked = filterAndRankTracks(context.allTracks, params.query);
    if (ranked.length > 0) {
      params.track = ranked[0];
    }
  }

  // Resolve CHANGE_SCENE sceneId/query against allScenes
  if (action === MUSICLY_ACTIONS.CHANGE_SCENE && Array.isArray(context.allScenes)) {
    const needle = String(params.sceneId || params.query || '').toLowerCase().trim();
    const matched = context.allScenes.find(
      s => s.id.toLowerCase() === needle || (s.name || '').toLowerCase().includes(needle)
    );
    if (matched) {
      params.scene = matched;
      params.sceneId = matched.id;
    }
  }

  // Resolve PLAY_PLAYLIST against playlists
  if (action === MUSICLY_ACTIONS.PLAY_PLAYLIST && params.query) {
    const q = String(params.query).toLowerCase().trim();
    const allPl = [...(context.publicPlaylists || []), ...(context.userPlaylists || [])];
    const matchedPl = allPl.find(p => (p.name || p.title || '').toLowerCase().includes(q));
    if (matchedPl) {
      params.playlist = matchedPl;
    }
  }

  return { action, params };
}

export class GeminiVoiceAgent {
  constructor() {
    this.interpretCallable = null;
    try {
      if (functions) {
        this.interpretCallable = httpsCallable(functions, 'interpretMusiclyCommand');
      }
    } catch {
      // Optional cloud function
    }
  }

  getApiKey() {
    const custom = getCustomGeminiApiKey();
    if (custom) return custom;
    if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) {
      return import.meta.env.VITE_GEMINI_API_KEY;
    }
    return '';
  }

  /**
   * Interpret any natural-language utterance via Google Gemini AI.
   * Returns null if neither client API key nor Cloud Function succeeds.
   */
  async interpret(transcript, context = {}) {
    if (!transcript || !String(transcript).trim()) return null;

    const systemPrompt = buildSystemPrompt(context);
    const apiKey = this.getApiKey();

    // 1. Direct Gemini API if key is configured
    if (apiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: transcript }] }],
              generationConfig: {
                temperature: 0.2,
                responseMimeType: 'application/json',
                responseSchema: RESPONSE_SCHEMA,
              },
            }),
          }
        );

        if (res.ok) {
          const data = await res.json();
          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const parsed = JSON.parse(rawText);
            return this._formatResult(parsed, context);
          }
        }
      } catch (err) {
        console.warn('[GeminiVoiceAgent] Direct Gemini request note:', err?.message || err);
      }
    }

    // 2. Firebase Cloud Function fallback (uses server-side GEMINI_API_KEY)
    if (this.interpretCallable) {
      try {
        const response = await this.interpretCallable({
          transcript,
          systemPrompt,
          responseSchema: RESPONSE_SCHEMA,
        });
        if (response?.data?.actions?.length) {
          return this._formatResult(response.data, context);
        }
      } catch (err) {
        console.warn('[GeminiVoiceAgent] Cloud interpret note:', err?.message || err);
      }
    }

    // 3. Offline / no-key multi-clause fallback so compound commands still work locally
    return this._localMultiStepFallback(transcript, context);
  }

  _localMultiStepFallback(transcript, context = {}) {
    const clauses = String(transcript)
      .split(/\s*(?:,|;|\band\b|\bthen\b)\s*/i)
      .map(c => c.trim())
      .filter(Boolean);

    if (clauses.length <= 1) return null;

    const actions = [];
    const responses = [];
    for (const clause of clauses) {
      const parsed = VoiceCommandParser.parse(clause, context, 0.9);
      if (parsed && parsed.action && parsed.action !== MUSICLY_ACTIONS.UNKNOWN) {
        actions.push({ action: parsed.action, ...(parsed.params || {}) });
        if (parsed.spokenText) responses.push(parsed.spokenText);
      }
    }

    if (actions.length === 0) return null;
    return {
      actions,
      spokenText: responses[responses.length - 1] || 'Done.',
      source: 'local_compound',
    };
  }

  _formatResult(geminiJson, context) {
    const rawActions = Array.isArray(geminiJson?.actions) ? geminiJson.actions : [];
    if (rawActions.length === 0) return null;

    const hydratedActions = rawActions.map(a => hydrateActionParams(a, context));
    const spokenText = geminiJson?.spokenText || 'Done.';
    return {
      actions: hydratedActions,
      spokenText,
      source: 'gemini',
    };
  }
}

export const geminiVoiceAgent = new GeminiVoiceAgent();

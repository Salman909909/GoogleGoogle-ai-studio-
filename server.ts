import 'dotenv/config';
import express from 'express';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;

const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
const ALLOWED_SINGLE_MODELS = new Set([
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
]);

const VOICE_AUDITION_SCRIPTS: Record<string, { text: string; style: string }> = {
  Kore: {
    text: 'Good morning. Today we examine how subtle shifts in pacing shape clarity and listener trust.',
    style: 'Clear, warm, articulate studio narrator',
  },
  Puck: {
    text: 'Welcome back to the show! Stick around because we have a packed lineup coming right up.',
    style: 'Bright, upbeat, conversational host',
  },
  Charon: {
    text: 'Beneath the quiet surface of the harbor, decades of maritime history waited patiently to be mapped.',
    style: 'Deep, measured documentary voice',
  },
  Fenrir: {
    text: 'Every precision instrument begins with a clean design, tested under pressure until nothing unnecessary remains.',
    style: 'Confident, resonant commercial narration',
  },
  Zephyr: {
    text: 'Take a slow breath in, settle your shoulders, and let the room around you grow completely still.',
    style: 'Calm, airy, unhurried guide',
  },
};

const auditionCache = new Map<string, { audioBase64: string; mimeType: string }>();

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.'),
      { statusCode: 500 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; statusCode?: number; message?: string };
  const rawMessage = errObj?.message || 'Speech generation failed.';
  let status = errObj?.statusCode || errObj?.status || 500;

  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
    status = 403;
    return {
      status,
      message: 'API key is invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    status = 429;
    return {
      status,
      message: 'Rate limit or quota reached for speech generation. Please wait a moment and try again.',
    };
  }
  if (status < 400 || status >= 600) {
    status = 500;
  }
  return { status, message: rawMessage };
}

function extractInlineAudio(response: {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        inlineData?: { data?: string; mimeType?: string };
      }>;
    };
  }>;
}): { audioBase64: string; mimeType: string } | null {
  const parts = response.candidates?.[0]?.content?.parts;
  if (!parts) return null;
  for (const part of parts) {
    if (part.inlineData?.data) {
      return {
        audioBase64: part.inlineData.data,
        mimeType: part.inlineData.mimeType || 'audio/wav',
      };
    }
  }
  return null;
}

interface DialogueTurnInput {
  speaker: 'A' | 'B';
  text: string;
}

interface SpeakerConfigInput {
  name: string;
  voiceName: string;
  style?: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/tts/audition', async (req, res) => {
    try {
      const voiceName = typeof req.body?.voiceName === 'string' ? req.body.voiceName.trim() : '';
      if (!ALLOWED_VOICES.has(voiceName)) {
        res.status(400).json({ error: 'Invalid voice selection.' });
        return;
      }

      const cached = auditionCache.get(voiceName);
      if (cached) {
        res.json({
          voiceName,
          audioBase64: cached.audioBase64,
          mimeType: cached.mimeType,
          model: 'gemini-3.8-flash-lite-tts',
        });
        return;
      }

      const script = VOICE_AUDITION_SCRIPTS[voiceName];
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: script.text,
                speechMetadata: { style: script.style },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const audio = extractInlineAudio(response);
      if (!audio) {
        res.status(502).json({ error: 'No audio data returned by the speech model.' });
        return;
      }

      auditionCache.set(voiceName, audio);
      res.json({
        voiceName,
        audioBase64: audio.audioBase64,
        mimeType: audio.mimeType,
        model: 'gemini-3.8-flash-lite-tts',
      });
    } catch (error) {
      const parsed = parseGeminiError(error);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  app.post('/api/tts/generate', async (req, res) => {
    try {
      const mode = req.body?.mode === 'dialogue' ? 'dialogue' : 'single';
      const ai = getAiClient();

      if (mode === 'single') {
        const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
        const voiceName = typeof req.body?.voiceName === 'string' ? req.body.voiceName.trim() : 'Kore';
        const style = typeof req.body?.style === 'string' ? req.body.style.trim() : '';
        const requestedModel =
          typeof req.body?.model === 'string' ? req.body.model.trim() : 'gemini-3.8-flash-lite-tts';

        if (!rawText) {
          res.status(400).json({ error: 'Please enter text to convert to speech.' });
          return;
        }
        if (rawText.length > 6000) {
          res.status(400).json({ error: 'Script exceeds the 6,000-character limit per take.' });
          return;
        }
        if (!ALLOWED_VOICES.has(voiceName)) {
          res.status(400).json({ error: 'Selected voice is not supported.' });
          return;
        }
        const model = ALLOWED_SINGLE_MODELS.has(requestedModel)
          ? requestedModel
          : 'gemini-3.8-flash-lite-tts';

        const part: { text: string; speechMetadata?: { style: string } } = {
          text: rawText,
        };
        if (style) {
          part.speechMetadata = { style: style.slice(0, 240) };
        }

        const response = await ai.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [part] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        });

        const audio = extractInlineAudio(response);
        if (!audio) {
          res.status(502).json({ error: 'The speech model returned an empty audio response.' });
          return;
        }

        res.json({
          audioBase64: audio.audioBase64,
          mimeType: audio.mimeType,
          model,
          mode: 'single',
        });
        return;
      }

      // Two-speaker dialogue mode
      const turnsInput = Array.isArray(req.body?.turns) ? (req.body.turns as DialogueTurnInput[]) : [];
      const speakersInput = req.body?.speakers as
        | { A?: SpeakerConfigInput; B?: SpeakerConfigInput }
        | undefined;

      const speakerAName = (speakersInput?.A?.name || 'Alex').trim().slice(0, 40) || 'Alex';
      let speakerBName = (speakersInput?.B?.name || 'Sam').trim().slice(0, 40) || 'Sam';
      if (speakerBName.toLowerCase() === speakerAName.toLowerCase()) {
        speakerBName = `${speakerBName} 2`;
      }

      const speakerAVoice = ALLOWED_VOICES.has(speakersInput?.A?.voiceName || '')
        ? (speakersInput?.A?.voiceName as string)
        : 'Puck';
      const speakerBVoice = ALLOWED_VOICES.has(speakersInput?.B?.voiceName || '')
        ? (speakersInput?.B?.voiceName as string)
        : 'Kore';

      const speakerAStyle = (speakersInput?.A?.style || '').trim().slice(0, 200);
      const speakerBStyle = (speakersInput?.B?.style || '').trim().slice(0, 200);

      const validTurns = turnsInput
        .filter((t) => t && (t.speaker === 'A' || t.speaker === 'B') && typeof t.text === 'string' && t.text.trim().length > 0)
        .map((t) => ({
          speaker: t.speaker,
          text: t.text.trim(),
        }));

      if (validTurns.length === 0) {
        res.status(400).json({ error: 'Add at least one dialogue line before generating speech.' });
        return;
      }

      const totalChars = validTurns.reduce((sum, t) => sum + t.text.length, 0);
      if (totalChars > 6000) {
        res.status(400).json({ error: 'Dialogue script exceeds the 6,000-character limit per take.' });
        return;
      }

      const parts = validTurns.map((turn) => {
        const isA = turn.speaker === 'A';
        const speakerName = isA ? speakerAName : speakerBName;
        const style = isA ? speakerAStyle : speakerBStyle;
        const speechMetadata: { speaker: string; style?: string } = { speaker: speakerName };
        if (style) {
          speechMetadata.style = style;
        }
        return {
          text: `${speakerName}: ${turn.text}`,
          speechMetadata,
        };
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-tts',
        contents: [{ role: 'user', parts }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                {
                  speaker: speakerAName,
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: speakerAVoice },
                  },
                },
                {
                  speaker: speakerBName,
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: speakerBVoice },
                  },
                },
              ],
            },
          },
        },
      });

      const audio = extractInlineAudio(response);
      if (!audio) {
        res.status(502).json({ error: 'The speech model returned an empty audio response.' });
        return;
      }

      res.json({
        audioBase64: audio.audioBase64,
        mimeType: audio.mimeType,
        model: 'gemini-3.8-flash-tts',
        mode: 'dialogue',
      });
    } catch (error) {
      const parsed = parseGeminiError(error);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadence server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

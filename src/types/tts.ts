export type VoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export type TtsMode = 'single' | 'dialogue';

export type SingleTtsModel = 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts';

export interface VoiceProfile {
  name: VoiceName;
  timbre: string;
  register: string;
  idealFor: string;
}

export interface DialogueTurn {
  id: string;
  speaker: 'A' | 'B';
  text: string;
}

export interface SpeakerSetup {
  name: string;
  voiceName: VoiceName;
  style: string;
}

export interface SinglePreset {
  id: string;
  label: string;
  voiceName: VoiceName;
  model: SingleTtsModel;
  style: string;
  text: string;
}

export interface DialoguePreset {
  id: string;
  label: string;
  speakers: {
    A: SpeakerSetup;
    B: SpeakerSetup;
  };
  turns: Array<{ speaker: 'A' | 'B'; text: string }>;
}

export interface SavedTake {
  id: string;
  title: string;
  mode: TtsMode;
  model: string;
  voiceSummary: string;
  styleSummary: string;
  scriptPreview: string;
  singlePayload?: {
    text: string;
    voiceName: VoiceName;
    style: string;
    model: SingleTtsModel;
  };
  dialoguePayload?: {
    speakers: {
      A: SpeakerSetup;
      B: SpeakerSetup;
    };
    turns: DialogueTurn[];
  };
  audioBase64: string;
  mimeType: string;
  durationSec: number;
  wordCount: number;
  createdAt: number;
}

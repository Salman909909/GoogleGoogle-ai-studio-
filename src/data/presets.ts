import { DialoguePreset, SinglePreset, VoiceProfile } from '../types/tts';

export const VOICE_PROFILES: VoiceProfile[] = [
  {
    name: 'Kore',
    timbre: 'Clear & Warm',
    register: 'Mid-alto',
    idealFor: 'Editorial narration, briefings, product explainers',
  },
  {
    name: 'Puck',
    timbre: 'Bright & Spirited',
    register: 'Tenor',
    idealFor: 'Podcast hosting, conversational dialogue, trailers',
  },
  {
    name: 'Charon',
    timbre: 'Deep & Measured',
    register: 'Baritone',
    idealFor: 'Documentaries, audiobooks, authoritative summaries',
  },
  {
    name: 'Fenrir',
    timbre: 'Bold & Resonant',
    register: 'Low-mid',
    idealFor: 'Keynotes, brand films, technical announcements',
  },
  {
    name: 'Zephyr',
    timbre: 'Calm & Airy',
    register: 'Soft mezzo',
    idealFor: 'Mindfulness guides, accessibility readers, quiet essays',
  },
];

export const STYLE_SUGGESTIONS: string[] = [
  'Clear, unhurried studio narrator',
  'Crisp morning news anchor',
  'Warm, intimate audiobook reading',
  'Upbeat, conversational host',
  'Calm, steady mindfulness guide',
  'Measured documentary voiceover',
];

export const VOCAL_CUES: Array<{ token: string; label: string; description: string }> = [
  { token: '<breath>', label: 'Breath', description: 'Natural inhale pause before a phrase' },
  { token: '<laugh>', label: 'Laugh', description: 'Brief spontaneous chuckle or laugh' },
  { token: '<gasp>', label: 'Gasp', description: 'Sharp surprised intake of breath' },
  { token: '|yeah|', label: 'Backchannel: yeah', description: 'Subtle conversational agreement cue' },
  { token: '|mhm|', label: 'Backchannel: mhm', description: 'Soft attentive listening cue' },
];

export const SINGLE_PRESETS: SinglePreset[] = [
  {
    id: 'briefing',
    label: 'Morning Briefing',
    voiceName: 'Kore',
    model: 'gemini-3.8-flash-lite-tts',
    style: 'Crisp, poised morning radio anchor',
    text: 'Good morning. Coastal wind farms generated a record forty-two percent of regional grid demand overnight, keeping wholesale energy prices steady ahead of the Tuesday commute. Meanwhile, municipal transit planners confirmed two new express rail lines will open for weekend testing later this month.',
  },
  {
    id: 'documentary',
    label: 'Field Documentary',
    voiceName: 'Charon',
    model: 'gemini-3.8-flash-lite-tts',
    style: 'Deep, unhurried documentary narrator with quiet authority',
    text: 'At four thousand meters, the air turns crystalline and thin. Every morning before sunrise, acoustic sensors anchored to the glacier record the subtle creak of shifting ice, translating centuries of slow movement into a soundscape researchers can finally hear.',
  },
  {
    id: 'expressive-story',
    label: 'Expressive Reading',
    voiceName: 'Zephyr',
    model: 'gemini-3.8-flash-tts',
    style: 'Intimate, warm storyteller speaking softly by lamplight',
    text: 'She paused at the doorway of the old conservatory, listening to rain tap against the glass roof. <breath> For ten years the piano had sat untouched under linen, yet the moment she lifted the fallboard, the room felt awake again.',
  },
];

export const DIALOGUE_PRESETS: DialoguePreset[] = [
  {
    id: 'podcast-intro',
    label: 'Design Podcast',
    speakers: {
      A: {
        name: 'Maya',
        voiceName: 'Kore',
        style: 'Curious, articulate podcast host',
      },
      B: {
        name: 'Julian',
        voiceName: 'Puck',
        style: 'Thoughtful, enthusiastic guest engineer',
      },
    },
    turns: [
      {
        speaker: 'A',
        text: 'Welcome back to Signal & Craft. <breath> Today we are talking about why tiny acoustic details make software feel unexpectedly human.',
      },
      {
        speaker: 'B',
        text: '|yeah| People notice timing long before they notice visual polish. A twenty-millisecond hesitation feels completely different from a crisp response.',
      },
      {
        speaker: 'A',
        text: '|mhm| And when you tested that with your studio team last autumn, did everyone hear the difference right away?',
      },
      {
        speaker: 'B',
        text: '<laugh> Immediately. Within thirty seconds, half the room stopped looking at the screen and started leaning toward the speakers.',
      },
    ],
  },
  {
    id: 'support-call',
    label: 'Concierge Briefing',
    speakers: {
      A: {
        name: 'Elena',
        voiceName: 'Zephyr',
        style: 'Calm, attentive hospitality concierge',
      },
      B: {
        name: 'Marcus',
        voiceName: 'Fenrir',
        style: 'Polite, brisk business traveler',
      },
    },
    turns: [
      {
        speaker: 'A',
        text: 'Good evening, Mister Vance. Your luggage arrived ahead of schedule and is already waiting in suite fourteen.',
      },
      {
        speaker: 'B',
        text: '|yeah| That is a relief, thank you. Did the early shuttle for the harbor conference leave at seven or seven-thirty?',
      },
      {
        speaker: 'A',
        text: 'Seven-fifteen sharp from the east courtyard. <breath> I have also reserved a quiet table by the window for breakfast at six-thirty.',
      },
    ],
  },
];

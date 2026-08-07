const CLIP_DURATION = 8;

const songs = [
  {
    id: 1,
    title: "Song 1",
    file: "/audio/Song1.mp3",
    startTime: 8,
  },
  {
    id: 2,
    title: "Song 2",
    file: "/audio/Song2.mp3",
    startTime: 8,
  },
  {
    id: 3,
    title: "Song 3",
    file: "/audio/Song3.mp3",
    startTime: 8,
  },
];

const questionTemplates = [
  {
    type: "eq",
    prompt: "Which clip has more bass?",
    effectSettings: {
      filterType: "lowshelf",
      frequency: 180,
      gain: 9,
    },
  },
  {
    type: "panning",
    prompt: "Which clip is farther to the right?",
    effectSettings: {
      pan: 0.8,
    },
  },
  {
    type: "reverb",
    prompt: "Which clip has more reverb?",
    effectSettings: {
      wet: 0.55,
    },
  },
];

export const questions = songs.flatMap((song) =>
  questionTemplates.map((template, questionIndex) => ({
    id: `${song.id}-${template.type}`,
    songTitle: song.title,
    audioFile: song.file,
    type: template.type,
    prompt: template.prompt,

    startTime:
      song.startTime + questionIndex * CLIP_DURATION,

    duration: CLIP_DURATION,

    correctAnswer: Math.random() < 0.5 ? "A" : "B",

    effectSettings: template.effectSettings,
  }))
);
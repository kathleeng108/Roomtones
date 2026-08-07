import { useRef, useState } from "react";
import "./App.css";
import { questions } from "./data/questions";

const CONFETTI_PIECES = Array.from({ length: 42 }, (_, index) => ({
  id: index,
  left: `${(index * 37) % 100}%`,
  delay: `${(index % 9) * 0.08}s`,
  duration: `${2.4 + (index % 6) * 0.18}s`,
  rotation: `${(index * 53) % 360}deg`,
  shape: index % 3,
}));

function App() {
  const [enteredStudio, setEnteredStudio] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [isPlaying, setIsPlaying] = useState(null);
  const [completedLevel, setCompletedLevel] = useState(null);
  const [gameComplete, setGameComplete] = useState(false);

  const audioContextRef = useRef(null);
  const activeSourceRef = useRef(null);
  const audioBufferCacheRef = useRef({});

  const currentQuestion = questions[currentQuestionIndex];
  const currentLevel = Math.floor(currentQuestionIndex / 3) + 1;

  const questionsCompletedInLevel =
  completedLevel !== null ? 3 : currentQuestionIndex % 3;

const roomImages = {
  1: "/rooms/Room Level 1.png",
  2: "/rooms/Room Level 2.png",
  3: "/rooms/Room Level 3.png",
};

const roomEquipment = {
  1: [
    "Wired earbuds",
    "Small desktop speaker",
    "Basic laptop audio connection",
    "Handheld SM58 dynamic microphone",
  ],

  2: [
    "Padded closed-back headphones",
    "Two Yamaha HS5 studio monitors",
    "Scarlett audio interface",
    "Condenser microphone with shock mount",
  ],

  3: [
    "Professional studio headphones",
    "Two Yamaha HS8 studio monitors",
    "Apollo audio interface",
    "Ribbon microphone with pop filter",
    "Monitor stands and acoustic treatment",
  ],
};

function getAudioContext() {


    if (!audioContextRef.current) {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) {
        throw new Error("Web Audio is not supported in this browser.");
      }

      audioContextRef.current = new AudioContextClass();
    }

    return audioContextRef.current;
  }

  async function getAudioBuffer(audioFile) {
    const audioContext = getAudioContext();

    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }

    if (audioBufferCacheRef.current[audioFile]) {
      return audioBufferCacheRef.current[audioFile];
    }

    const response = await fetch(audioFile);

    if (!response.ok) {
      throw new Error(`Could not load ${audioFile}`);
    }

    const fileData = await response.arrayBuffer();
    const audioBuffer = await audioContext.decodeAudioData(fileData);

    audioBufferCacheRef.current[audioFile] = audioBuffer;

    return audioBuffer;
  }

  function createReverbImpulse(audioContext) {
    const reverbLengthInSeconds = 2;
    const frameCount =
      audioContext.sampleRate * reverbLengthInSeconds;

    const impulse = audioContext.createBuffer(
      2,
      frameCount,
      audioContext.sampleRate
    );

    for (
      let channel = 0;
      channel < impulse.numberOfChannels;
      channel += 1
    ) {
      const channelData = impulse.getChannelData(channel);

      for (let frame = 0; frame < frameCount; frame += 1) {
        const fade = Math.pow(1 - frame / frameCount, 2.5);

        channelData[frame] =
          (Math.random() * 2 - 1) * fade;
      }
    }

    return impulse;
  }

  function stopCurrentSample() {
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop();
      } catch {
        // The sample may already have stopped.
      }

      activeSourceRef.current = null;
    }

    setIsPlaying(null);
  }

  async function playSample(sampleLetter) {
    if (completedLevel !== null || gameComplete) {
      return;
    }

    try {
      stopCurrentSample();
      setFeedback("");
      setIsPlaying(sampleLetter);

      const audioContext = getAudioContext();

      if (audioContext.state === "suspended") {
        await audioContext.resume();
      }

      const audioBuffer = await getAudioBuffer(
        currentQuestion.audioFile
      );

      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      activeSourceRef.current = source;

      const isEffectedSample =
        sampleLetter === currentQuestion.correctAnswer;

      if (!isEffectedSample) {
        source.connect(audioContext.destination);
      } else if (currentQuestion.type === "eq") {
        const filter = audioContext.createBiquadFilter();

        filter.type =
          currentQuestion.effectSettings.filterType;

        filter.frequency.value =
          currentQuestion.effectSettings.frequency;

        filter.gain.value =
          currentQuestion.effectSettings.gain;

        source.connect(filter);
        filter.connect(audioContext.destination);
      } else if (currentQuestion.type === "panning") {
        const panner = audioContext.createStereoPanner();

        panner.pan.value =
          currentQuestion.effectSettings.pan;

        source.connect(panner);
        panner.connect(audioContext.destination);
      } else if (currentQuestion.type === "reverb") {
        const convolver = audioContext.createConvolver();
        const dryGain = audioContext.createGain();
        const wetGain = audioContext.createGain();

        const wetAmount =
          currentQuestion.effectSettings.wet;

        convolver.buffer =
          createReverbImpulse(audioContext);

        dryGain.gain.value = 1 - wetAmount;
        wetGain.gain.value = wetAmount;

        source.connect(dryGain);
        dryGain.connect(audioContext.destination);

        source.connect(convolver);
        convolver.connect(wetGain);
        wetGain.connect(audioContext.destination);
      }

      const latestPossibleStart = Math.max(
        0,
        audioBuffer.duration - currentQuestion.duration
      );

      const safeStartTime = Math.min(
        currentQuestion.startTime,
        latestPossibleStart
      );

      source.onended = () => {
        if (activeSourceRef.current === source) {
          activeSourceRef.current = null;
          setIsPlaying(null);
        }
      };

      source.start(
        0,
        safeStartTime,
        currentQuestion.duration
      );
    } catch (error) {
      console.error("Audio playback failed:", error);
      setIsPlaying(null);
      setFeedback("The audio could not play.");
    }
  }

  function moveToNextQuestion() {
    setCurrentQuestionIndex(
      (previousIndex) => previousIndex + 1
    );

    setFeedback("");
  }

  function handleAnswer(selectedAnswer) {
    if (completedLevel !== null || gameComplete) {
      return;
    }

    stopCurrentSample();

    const isCorrect =
      selectedAnswer === currentQuestion.correctAnswer;

    if (!isCorrect) {
      setFeedback("Not quite—listen again!");
      return;
    }

    setFeedback("Correct!");

    const completedQuestionNumber =
      currentQuestionIndex + 1;

    const finishedCurrentLevel =
      completedQuestionNumber % 3 === 0;

    const finishedEntireGame =
      completedQuestionNumber === questions.length;

    if (finishedCurrentLevel) {
      setCompletedLevel(currentLevel);

      window.setTimeout(() => {
        if (finishedEntireGame) {
          setCompletedLevel(null);
          setGameComplete(true);
          setFeedback("");
          return;
        }

        moveToNextQuestion();
        setCompletedLevel(null);
      }, 3000);

      return;
    }

    window.setTimeout(() => {
      moveToNextQuestion();
    }, 700);
  }

  function startTraining() {
    setEnteredStudio(true);
    setFeedback("");
    setCompletedLevel(null);
    setGameComplete(false);
  }

  function returnHome() {
    stopCurrentSample();
    setEnteredStudio(false);
    setFeedback("");
    setCompletedLevel(null);
    setGameComplete(false);
  }

  function restartGame() {
    stopCurrentSample();
    setCurrentQuestionIndex(0);
    setFeedback("");
    setCompletedLevel(null);
    setGameComplete(false);
  }

  return (
    <main
      className={`app ${
        enteredStudio ? "studio-mode" : ""
      }`}
    >
      <section className="home-screen">
        <div
          className="decorations"
          aria-hidden="true"
        >
          <span className="note note-one">♪</span>
          <span className="note note-two">♫</span>
          <span className="note note-three">♪</span>

          <span className="sparkle sparkle-one">✦</span>
          <span className="sparkle sparkle-two">✦</span>
          <span className="sparkle sparkle-three">✦</span>
        </div>

        <div className="home-content">
          <p className="eyebrow">
            An ear-training game
          </p>

         <h1 className="logo">roomtone</h1>

          <p className="tagline">
            Train your ears.
            <br />
            Build your studio.
          </p>

          <button
            type="button"
            className="start-button"
            onClick={startTraining}
          >
            Start Training
          </button>

          <p className="credit">
            Designed and built by Kathleen Gao
          </p>
        </div>
      </section>

      <section
        className="studio-screen"
        aria-hidden={!enteredStudio}
      >
        <header className="studio-header">
          <button
            type="button"
            className="home-button"
            onClick={returnHome}
            aria-label="Return to home"
          >
            roomtone
          </button>

          <div className="level-progress-area">
            <p className="level-label">
              LEVEL {currentLevel}
            </p>

            <div
              className="xp-bar"
              aria-label={`${questionsCompletedInLevel} of 3 questions completed in this level`}
            >
              {[1, 2, 3].map((segment) => (
                <span
                  key={segment}
                  className={`xp-segment ${
                    segment <= questionsCompletedInLevel
                      ? "filled"
                      : ""
                  }`}
                />
              ))}
            </div>
          </div>
        </header>

 <div className="room-stage">
  <img
    key={currentLevel}
    src={roomImages[Math.min(currentLevel, 3)]}
    alt={`Room level ${currentLevel}`}
    className="room-artwork"
  />

  <aside
    key={`equipment-${currentLevel}`}
    className="equipment-panel"
  >
    <p className="equipment-level">
      LEVEL {Math.min(currentLevel, 3)}
    </p>

    <h2 className="equipment-title">
      Equipment in Current Room
    </h2>

    <ul className="equipment-list">
      {roomEquipment[Math.min(currentLevel, 3)].map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  </aside>
</div>

        <section className="question-panel">
          <p className="question-number">
            QUESTION {currentQuestionIndex + 1} OF{" "}
            {questions.length}
          </p>

          <h2 className="question-title">
            {currentQuestion.prompt}
          </h2>

         <div className="play-section">
  <button
    type="button"
    className="play-button"
    onClick={() => {
      if (isPlaying === "A") {
        stopCurrentSample();
      } else {
        playSample("A");
      }
    }}
  >
    {isPlaying === "A"
      ? "■ STOP"
      : "▶ PLAY SAMPLE A"}
  </button>

  <button
    type="button"
    className="play-button"
    onClick={() => {
      if (isPlaying === "B") {
        stopCurrentSample();
      } else {
        playSample("B");
      }
    }}
  >
    {isPlaying === "B"
      ? "■ STOP"
      : "▶ PLAY SAMPLE B"}
  </button>
</div>

          <p className="answer-prompt">
            CHOOSE YOUR ANSWER
          </p>

          <div className="answer-section">
            <button
              type="button"
              className="answer-button"
              onClick={() => handleAnswer("A")}
            >
              A
            </button>

            <button
              type="button"
              className="answer-button"
              onClick={() => handleAnswer("B")}
            >
              B
            </button>
          </div>

          <p
            className="answer-feedback"
            aria-live="polite"
          >
            {feedback}
          </p>
        </section>

        {completedLevel !== null && (
          <div
            className="confetti-celebration"
            role="status"
            aria-live="polite"
          >
            <div
              className="confetti-container"
              aria-hidden="true"
            >
              {CONFETTI_PIECES.map((piece) => (
                <span
                  key={piece.id}
                  className={`confetti-piece confetti-shape-${piece.shape}`}
                  style={{
                    left: piece.left,
                    animationDelay: piece.delay,
                    animationDuration: piece.duration,
                    "--confetti-rotation": piece.rotation,
                  }}
                />
              ))}
            </div>

            <div className="level-complete-message">
              <p>LEVEL {completedLevel} COMPLETE!</p>
              <span>
                {completedLevel < 3
                  ? "Studio upgraded"
                  : "Master listener"}
              </span>
            </div>
          </div>
        )}

        {gameComplete && (
          <div className="game-complete-overlay">
            <div className="game-complete-card">
              <p className="game-complete-label">
                TRAINING COMPLETE
              </p>

              <h2>You completed all 3 levels!</h2>

              <p>
                Your RoomTone studio is fully upgraded.
              </p>

              <button
                type="button"
                className="start-button"
                onClick={restartGame}
              >
                Play Again
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

export default App;
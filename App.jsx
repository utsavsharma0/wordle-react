import { useState, useEffect, useCallback, useMemo } from 'react';
import GameBoard from './components/GameBoard.jsx';
import Keyboard from './components/Keyboard.jsx';
import GameOverModal from './components/GameOverModal.jsx';
import { getRandomWord } from './data/words.js';
import { getKeyboardStatuses } from './utils/evaluateGuess.js';

const WORD_LENGTH = 5;
const MAX_GUESSES = 6;
const REVEAL_DURATION_MS = WORD_LENGTH * 250 + 500; // let the flip animation finish before showing the modal

function App() {
  // ---- Centralized game state ----
  const [solutionWord, setSolutionWord] = useState(() => getRandomWord()); // lazy init: picked once per game
  const [currentGuess, setCurrentGuess] = useState('');
  const [pastGuesses, setPastGuesses] = useState([]);
  const [gameStatus, setGameStatus] = useState('IN_PROGRESS'); // 'IN_PROGRESS' | 'WON' | 'LOST'

  // ---- UI-only state ----
  const [message, setMessage] = useState(null); // { text, id } where id restarts the timer on repeated messages
  const [shakeRow, setShakeRow] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // Keyboard colors are derived from state on each render, not stored as their own state.
  const keyStatuses = useMemo(
    () => getKeyboardStatuses(pastGuesses, solutionWord),
    [pastGuesses, solutionWord]
  );

  const flashMessage = useCallback((text) => {
    setMessage({ text, id: Date.now() });
    setShakeRow(true);
  }, []);

  // ---- Core input handler shared by physical and virtual keyboards ----
  const handleKey = useCallback(
    (key) => {
      if (gameStatus !== 'IN_PROGRESS') return; // input stops once the game is over

      if (key === 'ENTER') {
        if (currentGuess.length !== WORD_LENGTH) {
          flashMessage('Not enough letters');
          return;
        }
        const newPastGuesses = [...pastGuesses, currentGuess];
        setPastGuesses(newPastGuesses);
        setCurrentGuess('');

        if (currentGuess === solutionWord) {
          setGameStatus('WON');
        } else if (newPastGuesses.length >= MAX_GUESSES) {
          setGameStatus('LOST');
        }
        return;
      }

      if (key === 'BACKSPACE') {
        setCurrentGuess((prev) => prev.slice(0, -1));
        return;
      }

      // Only single A-Z letters, max 5 per row
      if (/^[A-Z]$/.test(key)) {
        setCurrentGuess((prev) => (prev.length < WORD_LENGTH ? prev + key : prev));
      }
    },
    [gameStatus, currentGuess, pastGuesses, solutionWord, flashMessage]
  );

  // ---- Physical keyboard listener ----
  // Re-attached only when handleKey changes. The cleanup removes the old listener,
  // so there's never more than one listener and no stale state.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
      if (e.key === 'Enter') {
        e.preventDefault();
        handleKey('ENTER');
      } else if (e.key === 'Backspace') {
        handleKey('BACKSPACE');
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleKey(e.key.toUpperCase());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKey]);

  // Clear the toast message and row shake after a short delay.
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => {
      setMessage(null);
      setShakeRow(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, [message]);

  // Show the modal once the final row has finished flipping.
  useEffect(() => {
    if (gameStatus === 'IN_PROGRESS') {
      setShowModal(false);
      return;
    }
    const timer = setTimeout(() => setShowModal(true), REVEAL_DURATION_MS);
    return () => clearTimeout(timer);
  }, [gameStatus]);

  const restartGame = () => {
    setSolutionWord(getRandomWord());
    setCurrentGuess('');
    setPastGuesses([]);
    setGameStatus('IN_PROGRESS');
    setMessage(null);
    setShakeRow(false);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Wordle</h1>
        <span className={`status-pill status-${gameStatus.toLowerCase()}`}>
          {gameStatus.replace('_', ' ')}
        </span>
      </header>

      <main className="game">
        <div className="toast-area" aria-live="polite">
          {message && <div className="toast">{message.text}</div>}
        </div>

        <GameBoard
          pastGuesses={pastGuesses}
          currentGuess={currentGuess}
          solution={solutionWord}
          gameStatus={gameStatus}
          shakeRow={shakeRow}
          shakeKey={message?.id}
        />

        <Keyboard onKey={handleKey} keyStatuses={keyStatuses} />
      </main>

      {showModal && (
        <GameOverModal
          gameStatus={gameStatus}
          solution={solutionWord}
          guessCount={pastGuesses.length}
          onRestart={restartGame}
        />
      )}
    </div>
  );
}

export default App;

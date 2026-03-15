'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import './globals.css';

export default function Home() {
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const createGame = async () => {
    if (!playerName.trim()) {
      setError('Please enter your name');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName })
      });

      if (!res.ok) {
        throw new Error('Failed to create game');
      }

      const data = await res.json();
      router.push(`/game/${data.roomCode}?name=${encodeURIComponent(playerName)}&host=true`);
    } catch (error) {
      console.error('Error creating game:', error);
      setError('Failed to create game. Please try again.');
      setLoading(false);
    }
  };

  const joinGame = () => {
    if (!playerName.trim()) {
      setError('Please enter your name');
      return;
    }
    if (!roomCode.trim()) {
      setError('Please enter a room code');
      return;
    }
    router.push(`/game/${roomCode.toUpperCase()}?name=${encodeURIComponent(playerName)}&host=false`);
  };

  return (
    <div className="container">
      <div className="home-card">
        <h1 className="title">
          <span className="emoji">🎯</span>
          Number Guessing Game
          <span className="emoji">🎯</span>
        </h1>
        
        <p className="subtitle">
          Guess your opponent's 4-digit number before they guess yours!
        </p>

        <div className="button-group">
          <div className="name-section">
            <input
              type="text"
              placeholder="Enter Your Name"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              maxLength={20}
              className="input"
            />
          </div>

          {error && <div className="error-text">{error}</div>}

          <button
            className="btn btn-primary"
            onClick={createGame}
            disabled={!playerName.trim() || loading}
          >
            {loading ? '🎲 Creating...' : '🎮 Create New Game'}
          </button>

          <div className="divider">
            <span>OR</span>
          </div>

          <div className="join-section">
            <input
              type="text"
              placeholder="Enter Room Code"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              maxLength={6}
              className="input"
            />
            <button
              className="btn btn-secondary"
              onClick={joinGame}
              disabled={!roomCode.trim() || !playerName.trim()}
            >
              🚀 Join Game
            </button>
          </div>
        </div>

        <div className="rules">
          <h3>📜 How to Play</h3>
          <ul>
            <li>🔢 Each player sets a secret 4-digit number</li>
            <li>🎯 Take turns guessing your opponent's number</li>
            <li>💡 Get feedback on how many digits match (not position)</li>
            <li>🏆 First to guess the exact number wins!</li>
          </ul>
        </div>
      </div>
    </div>
  );
}


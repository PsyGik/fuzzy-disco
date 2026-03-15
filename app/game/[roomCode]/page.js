'use client';

import { useState, useEffect, use, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Peer from 'peerjs';
import '../../globals.css';

export default function GameRoom({ params }) {
  const unwrappedParams = use(params);
  const searchParams = useSearchParams();
  const roomCode = unwrappedParams.roomCode;
  const playerName = searchParams.get('name') || 'Player';
  const isHost = searchParams.get('host') === 'true';

  const peerRef = useRef(null);
  const connectionRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [opponentName, setOpponentName] = useState('');
  const [mySecret, setMySecret] = useState('');
  const [secretSet, setSecretSet] = useState(false);
  const [opponentReady, setOpponentReady] = useState(false);
  const [guess, setGuess] = useState('');
  const [error, setError] = useState('');
  const [myTurn, setMyTurn] = useState(isHost); // Host goes first
  const [myGuesses, setMyGuesses] = useState([]);
  const [opponentGuesses, setOpponentGuesses] = useState([]);
  const [winner, setWinner] = useState(null);
  const [shakeGuess, setShakeGuess] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('Initializing...');

  // Count matching digits (unique, position-independent)
  const countMatches = (secret, guess) => {
    const secretSet = new Set(secret.split(''));
    const guessSet = new Set(guess.split(''));
    let matches = 0;
    for (const digit of guessSet) {
      if (secretSet.has(digit)) {
        matches++;
      }
    }
    return matches;
  };

  // Send data to peer
  const sendToPeer = (data) => {
    if (connectionRef.current && connectionRef.current.open) {
      connectionRef.current.send(data);
    }
  };

  // Handle incoming peer messages
  const handlePeerData = (data) => {
    console.log('Received:', data);

    switch (data.type) {
      case 'hello':
        setOpponentName(data.name);
        setConnected(true);
        setConnectionStatus('Connected!');
        // Send back our name
        sendToPeer({ type: 'hello', name: playerName });
        break;

      case 'secretSet':
        setOpponentReady(true);
        break;

      case 'guess':
        const matches = countMatches(mySecret, data.guess);
        const isExact = mySecret === data.guess;

        // Add to opponent's guesses
        setOpponentGuesses(prev => [...prev, { guess: data.guess, matches }]);

        // Send result back
        sendToPeer({
          type: 'guessResult',
          guess: data.guess,
          matches,
          isExact
        });

        if (isExact) {
          setWinner('opponent');
        } else {
          setMyTurn(true); // Now it's my turn
        }
        break;

      case 'guessResult':
        // Update my guess with the result
        setMyGuesses(prev => [...prev, { guess: data.guess, matches: data.matches }]);

        if (data.isExact) {
          setWinner('me');
        } else {
          setMyTurn(false); // Now it's opponent's turn
        }
        break;
    }
  };

  // Initialize PeerJS
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const peer = new Peer(isHost ? roomCode : undefined, {
      debug: 2
    });

    peerRef.current = peer;

    peer.on('open', (id) => {
      console.log('My peer ID:', id);
      setConnectionStatus(isHost ? 'Waiting for opponent...' : 'Connecting...');

      if (!isHost) {
        // Guest connects to host
        const conn = peer.connect(roomCode);
        connectionRef.current = conn;

        conn.on('open', () => {
          console.log('Connected to host');
          setConnected(true);
          setConnectionStatus('Connected!');
          conn.send({ type: 'hello', name: playerName });
        });

        conn.on('data', handlePeerData);

        conn.on('close', () => {
          setConnectionStatus('Connection lost');
          setConnected(false);
        });
      }
    });

    if (isHost) {
      peer.on('connection', (conn) => {
        console.log('Incoming connection');
        connectionRef.current = conn;

        conn.on('open', () => {
          console.log('Guest connected');
          setConnected(true);
          setConnectionStatus('Connected!');
        });

        conn.on('data', handlePeerData);

        conn.on('close', () => {
          setConnectionStatus('Connection lost');
          setConnected(false);
        });
      });
    }

    peer.on('error', (err) => {
      console.error('Peer error:', err);
      setError(`Connection error: ${err.type}`);
      setConnectionStatus('Connection error');
    });

    return () => {
      if (connectionRef.current) {
        connectionRef.current.close();
      }
      peer.destroy();
    };
  }, []);

  const setSecretNumber = () => {
    if (mySecret.length !== 4 || !/^\d{4}$/.test(mySecret)) {
      setError('Please enter exactly 4 digits');
      return;
    }

    setSecretSet(true);
    setError('');
    sendToPeer({ type: 'secretSet' });
  };

  const submitGuess = () => {
    if (guess.length !== 4 || !/^\d{4}$/.test(guess)) {
      setError('Please enter exactly 4 digits');
      setShakeGuess(true);
      setTimeout(() => setShakeGuess(false), 500);
      return;
    }

    if (!myTurn) {
      setError('Not your turn!');
      setShakeGuess(true);
      setTimeout(() => setShakeGuess(false), 500);
      return;
    }

    // Send guess to opponent
    sendToPeer({ type: 'guess', guess });
    setGuess('');
    setError('');
  };

  const bothReady = secretSet && opponentReady;

  return (
    <div className="container">
      <div className="game-card">
        <div className="game-header">
          <h1 className="game-title">🎯 Number Battle</h1>
          <div className="room-code">Room: <strong>{roomCode}</strong></div>
          <div className="player-badge">
            👤 {playerName} {isHost ? '(Host)' : '(Guest)'}
          </div>
          <div className="connection-status" style={{
            color: connected ? '#4facfe' : '#999',
            fontSize: '0.9rem',
            marginTop: '8px'
          }}>
            {connectionStatus}
          </div>
        </div>

        {/* Waiting for opponent to connect */}
        {!connected && (
          <div className="waiting-section pulse">
            <h2>⏳ {isHost ? 'Waiting for opponent...' : 'Connecting to host...'}</h2>
            {isHost && <p>Share this room code: <span className="code-highlight">{roomCode}</span></p>}
          </div>
        )}

        {/* Secret number setup */}
        {connected && !secretSet && (
          <div className="secret-section">
            <h2>🔐 Set Your Secret Number</h2>
            <p>Enter a 4-digit number (your opponent won't see this)</p>
            <div className="input-group">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={mySecret}
                onChange={(e) => setMySecret(e.target.value.replace(/\D/g, ''))}
                placeholder="1234"
                className="input secret-input"
                onKeyPress={(e) => e.key === 'Enter' && setSecretNumber()}
              />
              <button className="btn btn-primary" onClick={setSecretNumber}>
                ✅ Lock It In
              </button>
            </div>
          </div>
        )}

        {/* Waiting for opponent to set secret */}
        {secretSet && !opponentReady && (
          <div className="waiting-section pulse">
            <h2>⏳ Waiting for {opponentName || 'opponent'} to set their number...</h2>
          </div>
        )}

        {/* Game in progress */}
        {bothReady && !winner && (
          <div className="game-section">
            {/* Show my secret number */}
            <div className="my-secret-display">
              <h3>🔐 Your Secret Number</h3>
              <div className="secret-number-box">{mySecret}</div>
              <p className="secret-hint">Keep this hidden from {opponentName || 'your opponent'}!</p>
            </div>

            <div className={`turn-indicator ${myTurn ? 'my-turn' : 'their-turn'}`}>
              {myTurn ? '🎯 Your Turn!' : `⏳ ${opponentName || 'Opponent'}'s Turn`}
            </div>

            {myTurn && (
              <div className={`guess-section ${shakeGuess ? 'shake' : ''}`}>
                <h3>Make Your Guess</h3>
                <div className="input-group">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={guess}
                    onChange={(e) => setGuess(e.target.value.replace(/\D/g, ''))}
                    placeholder="1234"
                    className="input guess-input"
                    onKeyPress={(e) => e.key === 'Enter' && submitGuess()}
                  />
                  <button className="btn btn-success" onClick={submitGuess}>
                    🚀 Submit Guess
                  </button>
                </div>
                {error && <div className="error-text">{error}</div>}
              </div>
            )}

            {/* Guess history */}
            <div className="history-section">
              <div className="history-column">
                <h3>📊 Your Guesses</h3>
                <div className="guess-list">
                  {myGuesses.length === 0 ? (
                    <p className="empty-state">No guesses yet</p>
                  ) : (
                    myGuesses.slice().reverse().map((g, i) => (
                      <div key={i} className="guess-item my-guess">
                        <span className="guess-number">{g.guess}</span>
                        <span className="guess-result">
                          {g.matches} {g.matches === 1 ? 'match' : 'matches'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="history-column">
                <h3>👀 {opponentName || 'Opponent'}'s Guesses</h3>
                <div className="guess-list">
                  {opponentGuesses.length === 0 ? (
                    <p className="empty-state">No guesses yet</p>
                  ) : (
                    opponentGuesses.slice().reverse().map((g, i) => (
                      <div key={i} className="guess-item opponent-guess">
                        <span className="guess-number">{g.guess}</span>
                        <span className="guess-result">
                          {g.matches} {g.matches === 1 ? 'match' : 'matches'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Winner announcement */}
        {winner && (
          <div className={`winner-section celebrate ${winner === 'me' ? 'you-won' : 'you-lost'}`}>
            {winner === 'me' ? (
              <>
                <h1 className="winner-title">🎉 YOU WON! 🎉</h1>
                <p className="winner-text">You successfully guessed {opponentName || 'opponent'}'s number!</p>
              </>
            ) : (
              <>
                <h1 className="winner-title">😔 You Lost</h1>
                <p className="winner-text">{opponentName || 'Your opponent'} guessed your number first!</p>
              </>
            )}
            <button className="btn btn-primary" onClick={() => window.location.href = '/'}>
              🔄 Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}


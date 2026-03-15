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
  const pollingIntervalRef = useRef(null);
  const p2pTimeoutRef = useRef(null);

  const [gameState, setGameState] = useState(null);
  const [p2pConnected, setP2pConnected] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);
  const [mySecret, setMySecret] = useState('');
  const [guess, setGuess] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [shakeGuess, setShakeGuess] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('Connecting...');

  // Get or create persistent peer ID from localStorage
  const getPeerId = () => {
    if (typeof window === 'undefined') return null;
    const storageKey = `peer_${roomCode}_${isHost ? 'host' : 'guest'}`;
    let peerId = localStorage.getItem(storageKey);
    if (!peerId) {
      peerId = isHost ? roomCode : `${roomCode}_guest`;
      localStorage.setItem(storageKey, peerId);
    }
    return peerId;
  };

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

  // Fetch game state from server
  const fetchGameState = async () => {
    try {
      const res = await fetch(`/api/game/${roomCode}`);
      if (res.ok) {
        const data = await res.json();
        setGameState(data);
        setLoading(false);
        return data;
      } else {
        setError('Game not found');
        setLoading(false);
        return null;
      }
    } catch (err) {
      console.error('Error fetching game state:', err);
      return null;
    }
  };

  // Send game action to server
  const sendToServer = async (action, data) => {
    try {
      const res = await fetch(`/api/game/${roomCode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, playerId: isHost ? 'player1' : 'player2', data })
      });
      if (res.ok) {
        const updatedGame = await res.json();
        setGameState(updatedGame);
        return updatedGame;
      } else {
        const errorData = await res.json();
        setError(errorData.error);
        return null;
      }
    } catch (err) {
      console.error('Error sending to server:', err);
      setError('Connection error');
      return null;
    }
  };

  // Send data via P2P
  const sendToPeer = (data) => {
    if (connectionRef.current && connectionRef.current.open) {
      console.log('Sending via P2P:', data);
      connectionRef.current.send(data);
      return true;
    }
    return false;
  };

  // Handle incoming P2P messages
  const handlePeerData = async (data) => {
    console.log('Received P2P:', data);

    switch (data.type) {
      case 'hello':
        setConnectionStatus('P2P Connected!');
        setP2pConnected(true);
        if (p2pTimeoutRef.current) {
          clearTimeout(p2pTimeoutRef.current);
        }
        sendToPeer({ type: 'hello', name: playerName });
        break;

      case 'stateSync':
        // Sync state from peer (faster than polling)
        if (data.gameState) {
          setGameState(data.gameState);
        }
        break;
    }
  };

  // Sync action to both P2P and server
  const syncAction = async (action, data) => {
    // Always send to server for persistence
    const updatedState = await sendToServer(action, data);

    // Try to send via P2P if connected (for instant updates)
    if (p2pConnected && updatedState) {
      sendToPeer({ type: 'stateSync', gameState: updatedState });
    }

    return updatedState;
  };

  // Initialize game state and join room
  useEffect(() => {
    const initGame = async () => {
      if (isHost) {
        // Try to fetch existing game, create if doesn't exist
        const existingGame = await fetchGameState();
        if (!existingGame) {
          // Game doesn't exist (page reload or serverless reset), create it
          console.log('Game not found, creating new game...');
          try {
            const res = await fetch('/api/game', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ playerName })
            });
            if (res.ok) {
              const data = await res.json();
              // Verify the room code matches
              if (data.roomCode !== roomCode) {
                console.warn('Room code mismatch, using existing URL room code');
              }
              await fetchGameState();
            }
          } catch (err) {
            console.error('Failed to create game:', err);
            setError('Failed to initialize game');
          }
        }
      } else {
        // Guest joins the game
        const result = await sendToServer('join', { playerName });
        if (!result) {
          setError('Failed to join game. Room may not exist.');
        }
      }
    };

    initGame();
  }, []);

  // Initialize PeerJS with localStorage persistence
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const peerId = getPeerId();
    console.log('Initializing peer with ID:', peerId);

    // Set timeout to fallback to server polling if P2P fails
    p2pTimeoutRef.current = setTimeout(() => {
      if (!p2pConnected) {
        console.log('P2P timeout, using server fallback');
        setUsingFallback(true);
        setConnectionStatus('Using server sync');
      }
    }, 10000); // 10 second timeout

    const peer = new Peer(peerId, {
      debug: 2
    });

    peerRef.current = peer;

    peer.on('open', (id) => {
      console.log('My peer ID:', id);
      setConnectionStatus(isHost ? 'Waiting for opponent...' : 'Connecting to peer...');

      if (!isHost) {
        // Guest connects to host's peer ID
        const hostPeerId = roomCode;
        console.log('Connecting to host:', hostPeerId);
        const conn = peer.connect(hostPeerId);
        connectionRef.current = conn;

        conn.on('open', () => {
          console.log('P2P Connected to host');
          setP2pConnected(true);
          setConnectionStatus('P2P Connected!');
          if (p2pTimeoutRef.current) {
            clearTimeout(p2pTimeoutRef.current);
          }
          conn.send({ type: 'hello', name: playerName });
        });

        conn.on('data', handlePeerData);

        conn.on('close', () => {
          console.log('P2P connection closed');
          setConnectionStatus('P2P lost, using server');
          setP2pConnected(false);
          setUsingFallback(true);
        });

        conn.on('error', (err) => {
          console.error('Connection error:', err);
          setP2pConnected(false);
          setUsingFallback(true);
        });
      }
    });

    if (isHost) {
      peer.on('connection', (conn) => {
        console.log('Incoming P2P connection');
        connectionRef.current = conn;

        conn.on('open', () => {
          console.log('Guest connected via P2P');
          setP2pConnected(true);
          setConnectionStatus('P2P Connected!');
          if (p2pTimeoutRef.current) {
            clearTimeout(p2pTimeoutRef.current);
          }
        });

        conn.on('data', handlePeerData);

        conn.on('close', () => {
          console.log('P2P connection closed');
          setConnectionStatus('P2P lost, using server');
          setP2pConnected(false);
          setUsingFallback(true);
        });

        conn.on('error', (err) => {
          console.error('Connection error:', err);
          setP2pConnected(false);
          setUsingFallback(true);
        });
      });
    }

    peer.on('error', (err) => {
      console.error('Peer error:', err);
      setConnectionStatus('P2P failed, using server');
      setUsingFallback(true);
      if (p2pTimeoutRef.current) {
        clearTimeout(p2pTimeoutRef.current);
      }
    });

    return () => {
      if (p2pTimeoutRef.current) {
        clearTimeout(p2pTimeoutRef.current);
      }
      if (connectionRef.current) {
        connectionRef.current.close();
      }
      peer.destroy();
    };
  }, []);

  // Server polling fallback
  useEffect(() => {
    if (!p2pConnected || usingFallback) {
      console.log('Starting server polling...');
      pollingIntervalRef.current = setInterval(async () => {
        await fetchGameState();
      }, 1500); // Poll every 1.5 seconds

      return () => {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
        }
      };
    }
  }, [p2pConnected, usingFallback]);

  const setSecretNumber = async () => {
    if (mySecret.length !== 4 || !/^\d{4}$/.test(mySecret)) {
      setError('Please enter exactly 4 digits');
      return;
    }

    setError('');
    await syncAction('setSecret', { secret: mySecret, playerName });
  };

  const submitGuess = async () => {
    if (guess.length !== 4 || !/^\d{4}$/.test(guess)) {
      setError('Please enter exactly 4 digits');
      setShakeGuess(true);
      setTimeout(() => setShakeGuess(false), 500);
      return;
    }

    const playerId = isHost ? 'player1' : 'player2';
    const currentTurn = gameState?.currentTurn;

    if (currentTurn !== playerId) {
      setError('Not your turn!');
      setShakeGuess(true);
      setTimeout(() => setShakeGuess(false), 500);
      return;
    }

    await syncAction('guess', { guess });
    setGuess('');
    setError('');
  };

  // Derived state from gameState
  const playerId = isHost ? 'player1' : 'player2';
  const opponentId = isHost ? 'player2' : 'player1';
  const myPlayer = gameState?.[playerId];
  const opponent = gameState?.[opponentId];
  const secretSet = myPlayer?.ready || false;
  const opponentReady = opponent?.ready || false;
  const opponentName = opponent?.name || 'Opponent';
  const myTurn = gameState?.currentTurn === playerId;
  const myGuesses = gameState?.guesses?.filter(g => g.player === playerId) || [];
  const opponentGuesses = gameState?.guesses?.filter(g => g.player === opponentId) || [];
  const winner = gameState?.winner;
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
            color: (p2pConnected || !loading) ? '#4facfe' : '#999',
            fontSize: '0.9rem',
            marginTop: '8px'
          }}>
            {connectionStatus}
          </div>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="waiting-section pulse">
            <h2>⏳ Loading game...</h2>
          </div>
        )}

        {/* Waiting for opponent to join */}
        {!loading && !opponent?.joined && (
          <div className="waiting-section pulse">
            <h2>⏳ Waiting for opponent to join...</h2>
            {isHost && <p>Share this room code: <span className="code-highlight">{roomCode}</span></p>}
          </div>
        )}

        {/* Secret number setup */}
        {!loading && opponent?.joined && !secretSet && (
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


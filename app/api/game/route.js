import { NextResponse } from 'next/server';

// In-memory game storage (shared globally in serverless environment)
const games = global.games || (global.games = new Map());

function generateRoomCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export async function POST(request) {
  const body = await request.json();
  const { playerName } = body;
  const roomCode = generateRoomCode();

  games.set(roomCode, {
    roomCode,
    player1: {
      id: 'player1',
      name: playerName || 'Player 1',
      secret: null,
      ready: false
    },
    player2: {
      id: 'player2',
      name: null,
      secret: null,
      ready: false,
      joined: false
    },
    currentTurn: 'player1',
    guesses: [],
    winner: null,
    createdAt: Date.now()
  });

  return NextResponse.json({ roomCode });
}

export async function GET() {
  // Cleanup old games (older than 1 hour)
  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  for (const [code, game] of games.entries()) {
    if (game.createdAt < oneHourAgo) {
      games.delete(code);
    }
  }
  
  return NextResponse.json({ 
    activeGames: games.size,
    message: 'Game API is running' 
  });
}


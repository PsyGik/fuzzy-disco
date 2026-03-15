import { NextResponse } from 'next/server';
import { setGame, getAllGameKeys } from '@/lib/redis';

function generateRoomCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export async function POST(request) {
  const body = await request.json();
  const { playerName } = body;
  const roomCode = generateRoomCode();

  const gameData = {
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
  };

  await setGame(roomCode, gameData);

  console.log(`[API] Created game ${roomCode} in Redis`);
  console.log(`[API] Game data:`, gameData);

  return NextResponse.json({ roomCode });
}

export async function GET() {
  const keys = await getAllGameKeys();

  return NextResponse.json({
    activeGames: keys.length,
    message: 'Game API is running (Redis)'
  });
}


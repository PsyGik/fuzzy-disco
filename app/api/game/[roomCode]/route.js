import { NextResponse } from 'next/server';
import { getGame, setGame } from '@/lib/redis';

function countMatches(secret, guess) {
  const secretDigits = secret.split('');
  const guessDigits = guess.split('');
  
  // Count unique digits that appear in both numbers
  const secretSet = new Set(secretDigits);
  const guessSet = new Set(guessDigits);
  
  let matches = 0;
  for (const digit of guessSet) {
    if (secretSet.has(digit)) {
      matches++;
    }
  }
  
  return matches;
}

export async function GET(request, { params }) {
  const { roomCode } = await params;
  const game = await getGame(roomCode);

  console.log(`[API] GET /api/game/${roomCode}`);

  if (!game) {
    console.log(`[API] Game ${roomCode} not found in Redis`);
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }

  console.log(`[API] Returning game ${roomCode} from Redis`);
  return NextResponse.json(game);
}

export async function POST(request, { params }) {
  const { roomCode } = await params;
  const game = await getGame(roomCode);

  if (!game) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }

  const body = await request.json();
  const { action, playerId, data } = body;

  switch (action) {
    case 'join':
      if (game.player2.joined) {
        return NextResponse.json({ error: 'Game is full' }, { status: 400 });
      }
      game.player2.joined = true;
      break;

    case 'setSecret':
      if (playerId === 'player1') {
        game.player1.secret = data.secret;
        game.player1.ready = true;
      } else if (playerId === 'player2') {
        game.player2.secret = data.secret;
        game.player2.ready = true;
      }
      break;

    case 'guess':
      if (game.currentTurn !== playerId) {
        return NextResponse.json({ error: 'Not your turn' }, { status: 400 });
      }

      if (!game.player1.ready || !game.player2.ready) {
        return NextResponse.json({ error: 'Both players must set secrets' }, { status: 400 });
      }

      const opponent = playerId === 'player1' ? game.player2 : game.player1;
      const guess = data.guess;
      const matches = countMatches(opponent.secret, guess);
      const isExactMatch = opponent.secret === guess;

      const guessResult = {
        playerId,
        guess,
        matches,
        isExactMatch,
        timestamp: Date.now()
      };

      game.guesses.push(guessResult);

      if (isExactMatch) {
        game.winner = playerId;
      } else {
        // Switch turns
        game.currentTurn = playerId === 'player1' ? 'player2' : 'player1';
      }
      break;

    default:
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  }

  await setGame(roomCode, game);
  return NextResponse.json(game);
}


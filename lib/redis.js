import { Redis } from '@upstash/redis';

// Initialize Redis client with environment variables from Vercel
export const redis = new Redis({
  url: process.env.KV_REST_API_URL,
  token: process.env.KV_REST_API_TOKEN,
});

// Game state helpers
export async function getGame(roomCode) {
  const game = await redis.get(`game:${roomCode}`);
  return game;
}

export async function setGame(roomCode, gameData) {
  // Set game with 2 hour expiration
  await redis.set(`game:${roomCode}`, gameData, { ex: 7200 });
  return gameData;
}

export async function deleteGame(roomCode) {
  await redis.del(`game:${roomCode}`);
}

export async function getAllGameKeys() {
  const keys = await redis.keys('game:*');
  return keys;
}


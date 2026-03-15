# 🎯 Number Guessing Game

A playful multiplayer number guessing game where two players compete to guess each other's secret 4-digit numbers using **peer-to-peer connections**!

## 🎮 How to Play

1. **Player 1** enters their name and creates a new game → receives a room code
2. **Player 2** enters their name and joins using the room code
3. Both players set their secret 4-digit numbers
4. Players can see their own number but it's hidden from opponent
5. Players take turns guessing each other's numbers
6. After each guess, you'll see how many unique digits match (ignoring position)
7. First player to guess the exact number wins! 🏆

## 🚀 Running Locally

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Open http://localhost:3000 in your browser
```

## 📦 Deploy to Vercel

1. Push this code to a GitHub repository
2. Go to [Vercel](https://vercel.com)
3. Click "New Project"
4. Import your GitHub repository
5. Click "Deploy"

That's it! Vercel will automatically detect Next.js and deploy your app.

### Alternative: Deploy via Vercel CLI

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel
```

## 🎨 Features

- ✨ Playful animations and vibrant colors
- 🔗 **Peer-to-peer connections** using PeerJS (WebRTC)
- 🎭 Player names for personalized experience
- 👁️ See your own secret number during gameplay
- 📱 Responsive design for mobile and desktop
- 🎯 Turn-based gameplay
- 📊 Guess history tracking for both players
- 🏆 Winner celebration animations
- ⚡ Real-time communication (no server polling needed!)

## 🛠️ Tech Stack

- **Next.js 16** (App Router)
- **React 19**
- **PeerJS** for WebRTC peer-to-peer connections
- **Vanilla CSS** with animations
- **No database required** - direct P2P communication

## 📝 Game Rules

- Each player enters their name and a 4-digit number (duplicates allowed)
- Players can see their own number but it's hidden from opponent
- Players alternate turns guessing
- Feedback shows count of **unique** matching digits (position-independent)
- Example: Secret is `1932`, guess is `1234` → 3 matches (digits 1, 2, 3 appear in both)
- Example: Secret is `1123`, guess is `1111` → 1 match (only digit 1 is common)
- Win by guessing the exact number in correct positions

## 🔗 How P2P Works

- Uses **PeerJS** (built on WebRTC) for direct browser-to-browser communication
- Host creates a peer with the room code as their ID
- Guest connects directly to the host using the room code
- All game data (guesses, results) is exchanged directly between players
- No server-side game state storage needed
- Works across different devices and networks (uses STUN/TURN servers)

## 🎯 Project Structure

```
number-game/
├── app/
│   ├── game/
│   │   └── [roomCode]/page.js        # Game room UI with PeerJS logic
│   ├── page.js                       # Home page (create/join)
│   ├── layout.js                     # Root layout
│   └── globals.css                   # Global styles with animations
├── package.json
└── next.config.js
```

## 🧪 Testing Locally

1. Open http://localhost:3000 in **Browser 1**
2. Enter your name (e.g., "Alice") and click "Create New Game"
3. Copy the room code displayed
4. Open http://localhost:3000 in **Browser 2** (or incognito/different browser)
5. Enter your name (e.g., "Bob"), paste the room code, and click "Join Game"
6. Both players set their secret numbers
7. Play the game!

**Note:** For testing on different devices on the same network, use the Network URL shown in the terminal (e.g., `http://192.168.x.x:3000`)

Enjoy the game! 🎉


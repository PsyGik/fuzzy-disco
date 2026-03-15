export const metadata = {
  title: 'Number Guessing Game',
  description: 'A playful multiplayer number guessing game',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}


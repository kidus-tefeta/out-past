import React, { useState } from 'react'

// Welcome screen. A downloader sees just two clean choices: Sign in with Google,
// or go straight in as a guest. No API keys, no OAuth credential wall — the app
// ships with its own Google client baked in. Connecting Google Calendar is a
// separate, optional step inside the app after you are in.
export default function Login({ onSignIn, onSkip }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSignIn() {
    setBusy(true)
    setError('')
    try {
      await onSignIn()
    } catch (err) {
      setError(err?.message || 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="center-screen">
      <div className="card">
        <div style={{ textAlign: 'center', marginBottom: '8px' }}>
          <div style={{ fontFamily: "'Brush Script MT',cursive", fontSize: '52px', background: 'linear-gradient(180deg,#d98a68,#a94e2e)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', lineHeight: 1.2 }}>Welcome</div>
          <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', letterSpacing: '2px', marginTop: '4px' }}>BY KIDUS DIGITAL GROUP</div>
        </div>
        <h1>Out Past Focus</h1>
        <p className="lead">
          Sign in with Google, or jump straight in. Planning, KAI, tasks and Lock In
          work right away.
        </p>

        <button
          className="btn primary"
          onClick={handleSignIn}
          disabled={busy}
          style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}
        >
          {!busy && (
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.5 0 10.5-2.1 14.3-5.6l-6.6-5.6C29.6 34.5 26.9 35.5 24 35.5c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.3 5.7l6.6 5.6C41.9 36.3 44 30.7 44 24c0-1.3-.1-2.3-.4-3.5z" />
            </svg>
          )}
          {busy ? 'Waiting for browser…' : 'Sign in with Google'}
        </button>

        {onSkip && (
          <button className="btn ghost" onClick={onSkip} style={{ width: '100%', marginTop: 10, opacity: 0.9 }}>
            Go in without an account →
          </button>
        )}

        {error && <div className="error">{error}</div>}
      </div>
    </div>
  )
}

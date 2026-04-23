import React, { useState, useRef, useEffect } from 'react'
import { Send, Square } from 'lucide-react'

export default function ChatInput({ onSend, disabled, streaming, onStop }) {
  const [value, setValue] = useState('')
  const ref = useRef()

  useEffect(() => {
    ref.current?.focus()
  }, [])

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  function submit() {
    const text = value.trim()
    if (!text || disabled) return
    onSend(text)
    setValue('')
  }

  return (
    <div style={{
      padding: '12px 16px',
      borderTop: '1px solid var(--border)',
      background: 'var(--bg)',
      display: 'flex', gap: 8, alignItems: 'flex-end'
    }}>
      <textarea
        ref={ref}
        value={value}
        onChange={e => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Escreve uma mensagem… (Shift+Enter para nova linha)"
        rows={1}
        disabled={streaming}
        style={{
          flex: 1, resize: 'none', padding: '10px 12px',
          borderRadius: 8, fontSize: 14, lineHeight: 1.5,
          maxHeight: 200, overflowY: 'auto',
          border: '1px solid var(--border2)', background: 'var(--bg2)',
          color: 'var(--text)', transition: 'border-color 0.15s',
          fontFamily: 'var(--sans)'
        }}
        onInput={e => {
          e.target.style.height = 'auto'
          e.target.style.height = Math.min(e.target.scrollHeight, 200) + 'px'
        }}
      />
      <button
        onClick={streaming ? onStop : submit}
        style={{
          width: 38, height: 38, borderRadius: 8, flexShrink: 0,
          background: streaming ? 'rgba(255,77,106,0.15)' : (value.trim() ? 'var(--accent)' : 'var(--bg4)'),
          border: `1px solid ${streaming ? 'var(--danger)' : (value.trim() ? 'var(--accent2)' : 'var(--border2)')}`,
          color: streaming ? 'var(--danger)' : (value.trim() ? 'var(--bg)' : 'var(--text3)'),
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          transition: 'all 0.15s'
        }}
      >
        {streaming ? <Square size={14} /> : <Send size={14} />}
      </button>
    </div>
  )
}

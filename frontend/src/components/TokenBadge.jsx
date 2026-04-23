import React from 'react'
import { Zap } from 'lucide-react'

export default function TokenBadge({ meta }) {
  if (!meta) return null

  const { tokens_before, tokens_after, compression_ratio, summarized, provider,
          model_used, routing_reason, rag_chunks, effective_mode, state_active } = meta

  const saved = tokens_before - tokens_after
  const pct = Math.round((1 - compression_ratio) * 100)

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
      padding: '6px 12px', borderTop: '1px solid var(--border)',
      background: 'var(--bg2)', fontSize: 11, color: 'var(--text3)',
      fontFamily: 'var(--mono)'
    }}>
      <span className={`pill ${provider || 'ollama'}`}>
        {provider || '?'} · {model_used || '?'}
      </span>

      {effective_mode && (
        <span className={`pill ${effective_mode === 'state' ? 'kimi' : effective_mode === 'append' ? 'ollama' : 'accent'}`}>
          ⊕ {effective_mode}
        </span>
      )}

      {routing_reason && (
        <span style={{ color: 'var(--text3)', fontStyle: 'italic' }}>
          {routing_reason}
        </span>
      )}

      {tokens_before > 0 && (
        <span style={{ color: pct > 20 ? 'var(--accent)' : 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}>
          <Zap size={10} />
          {tokens_before.toLocaleString()} → {tokens_after?.toLocaleString() || tokens_before.toLocaleString()} tokens
          {pct > 0 && <span style={{ color: 'var(--accent)', marginLeft: 2 }}>(-{pct}%)</span>}
        </span>
      )}

      {summarized && (
        <span className="pill accent">∑ resumido</span>
      )}

      {rag_chunks > 0 && (
        <span className="pill accent">RAG ·{rag_chunks} chunks</span>
      )}
    </div>
  )
}

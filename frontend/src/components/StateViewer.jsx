import React, { useState } from 'react'
import { Database, ChevronDown, ChevronRight, RotateCcw, Eye } from 'lucide-react'
import { useChatStore } from '../store/chat'

function StateField({ label, value }) {
  if (!value || (Array.isArray(value) && value.length === 0)) return null
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>
        {label}
      </div>
      {Array.isArray(value) ? (
        <ul style={{ paddingLeft: 14, margin: 0 }}>
          {value.map((v, i) => (
            <li key={i} style={{ fontSize: 11.5, color: 'var(--text2)', marginBottom: 2 }}>{v}</li>
          ))}
        </ul>
      ) : (
        <div style={{ fontSize: 11.5, color: 'var(--text)', lineHeight: 1.5 }}>{value}</div>
      )}
    </div>
  )
}

export default function StateViewer() {
  const { activeId, conversationStates, contextMode, setContextMode } = useChatStore()
  const [expanded, setExpanded] = useState(true)
  const [showRaw, setShowRaw] = useState(false)

  const convState = conversationStates[activeId]
  const state = convState?.state
  const backupTurns = convState?.backupTurns || 0
  const hasState = state && (state.goal || state.context)

  const modeColors = {
    auto: 'var(--accent)',
    state: 'var(--kimi)',
    append: 'var(--ollama)'
  }

  return (
    <div style={{
      borderTop: '1px solid var(--border)',
      background: 'var(--bg2)'
    }}>
      {/* Header */}
      <div
        onClick={() => setExpanded(e => !e)}
        style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '8px 14px', cursor: 'pointer', userSelect: 'none'
        }}
      >
        <Database size={12} style={{ color: hasState ? 'var(--kimi)' : 'var(--text3)' }} />
        <span style={{ flex: 1, fontSize: 11, fontFamily: 'var(--mono)', letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text2)' }}>
          Estado
        </span>
        {hasState && (
          <span style={{
            fontSize: 10, padding: '1px 6px', borderRadius: 10,
            background: 'rgba(108,143,255,0.15)', color: 'var(--kimi)',
            border: '1px solid rgba(108,143,255,0.25)', fontFamily: 'var(--mono)'
          }}>
            activo
          </span>
        )}
        {expanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
      </div>

      {expanded && (
        <div style={{ padding: '0 14px 12px' }}>
          {/* Mode selector */}
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>
              Modo contexto
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {['auto', 'state', 'append'].map(mode => (
                <button
                  key={mode}
                  onClick={() => setContextMode(mode)}
                  style={{
                    flex: 1, padding: '4px 4px', borderRadius: 5, fontSize: 10,
                    fontFamily: 'var(--mono)',
                    background: contextMode === mode ? `rgba(${mode === 'auto' ? '0,212,170' : mode === 'state' ? '108,143,255' : '255,124,77'},0.15)` : 'var(--bg4)',
                    border: `1px solid ${contextMode === mode ? modeColors[mode] : 'var(--border)'}`,
                    color: contextMode === mode ? modeColors[mode] : 'var(--text3)',
                    transition: 'all 0.15s'
                  }}
                >
                  {mode}
                </button>
              ))}
            </div>
            <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 4, lineHeight: 1.4 }}>
              {contextMode === 'auto' && 'Detecta automaticamente. Estado activa após 3 turns iterativos.'}
              {contextMode === 'state' && 'Reescreve estado após cada turn. Máxima poupança em tasks.'}
              {contextMode === 'append' && 'Histórico completo. Melhor para conversas exploratórias.'}
            </div>
          </div>

          {/* State content */}
          {hasState ? (
            <div style={{
              background: 'var(--bg3)', border: '1px solid rgba(108,143,255,0.2)',
              borderRadius: 6, padding: '8px 10px', marginBottom: 8
            }}>
              <StateField label="Objetivo" value={state.goal} />
              <StateField label="Contexto" value={state.context} />
              <StateField label="Artefactos" value={state.artifacts} />
              <StateField label="Em aberto" value={state.open_questions} />
              <StateField label="Último turn" value={state.last_exchange_summary} />

              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                <button
                  onClick={() => setShowRaw(r => !r)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 4,
                    fontSize: 10, color: 'var(--text3)', padding: '2px 6px',
                    background: 'var(--bg4)', border: '1px solid var(--border)',
                    borderRadius: 4, fontFamily: 'var(--mono)'
                  }}
                >
                  <Eye size={9} /> raw JSON
                </button>
                {backupTurns > 0 && (
                  <span style={{ fontSize: 10, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}>
                    <RotateCcw size={9} /> backup: {backupTurns} msgs
                  </span>
                )}
              </div>

              {showRaw && (
                <pre style={{
                  marginTop: 8, padding: 8, background: 'var(--bg)',
                  border: '1px solid var(--border)', borderRadius: 4,
                  fontSize: 10, color: 'var(--text2)', overflow: 'auto',
                  maxHeight: 200, fontFamily: 'var(--mono)', lineHeight: 1.4
                }}>
                  {JSON.stringify(state, null, 2)}
                </pre>
              )}
            </div>
          ) : (
            <div style={{ fontSize: 11, color: 'var(--text3)', fontStyle: 'italic' }}>
              {contextMode === 'append'
                ? 'Modo append — estado não activo'
                : 'Estado ainda não inicializado (activa após 3 turns)'}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

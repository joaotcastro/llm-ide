import React from 'react'
import { useChatStore } from '../store/chat'

export default function SwarmPanel() {
  const {
    swarmMode, setSwarmMode,
    swarmAgents, toggleSwarmAgent, swarmResults
  } = useChatStore()

  return (
    <div style={{
      position: 'fixed',
      bottom: 80,
      right: 20,
      width: 280,
      background: 'var(--bg3)',
      border: '1px solid var(--border)',
      borderRadius: 12,
      padding: 16,
      boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
      zIndex: 100,
      animation: 'fadeIn 0.2s ease',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>🐝 Swarm Mode</h3>
        <button
          onClick={() => setSwarmMode(!swarmMode)}
          style={{
            padding: '4px 12px',
            borderRadius: 20,
            fontSize: 11,
            fontWeight: 500,
            background: swarmMode ? 'var(--accent)' : 'var(--bg4)',
            color: swarmMode ? '#000' : 'var(--text2)',
            border: `1px solid ${swarmMode ? 'var(--accent)' : 'var(--border)'}`,
            transition: 'all 0.2s',
          }}
        >
          {swarmMode ? 'ON' : 'OFF'}
        </button>
      </div>

      {swarmMode && (
        <>
          <p style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 12, lineHeight: 1.5 }}>
            Multiple agents process your request in parallel for better results.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {swarmAgents.map(agent => (
              <div
                key={agent.id}
                onClick={() => toggleSwarmAgent(agent.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 10px',
                  borderRadius: 8,
                  cursor: 'pointer',
                  background: agent.active ? 'rgba(0,212,170,0.08)' : 'transparent',
                  border: `1px solid ${agent.active ? 'var(--accent)' : 'var(--border)'}`,
                  transition: 'all 0.15s',
                  opacity: agent.active ? 1 : 0.5,
                }}
              >
                <span style={{ fontSize: 18 }}>{agent.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text)' }}>{agent.name}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)' }}>{agent.description}</div>
                </div>
                {agent.active && <span style={{ color: 'var(--accent)', fontSize: 14 }}>✓</span>}
              </div>
            ))}
          </div>

          {Object.keys(swarmResults).length > 0 && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              <h4 style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 8 }}>Results</h4>
              {swarmAgents.filter(a => swarmResults[a.id]).map(agent => (
                <div key={agent.id} style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 4 }}>
                  {agent.icon} {agent.name}: {swarmResults[agent.id].substring(0, 50)}...
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

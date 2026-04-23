import React from 'react'
import { Plus, MessageSquare, Trash2, ChevronRight } from 'lucide-react'
import { useChatStore } from '../store/chat'

export default function Sidebar() {
  const { conversations, activeId, setActive, addConversation, deleteConversation } = useChatStore()

  return (
    <div style={{
      width: 220, background: 'var(--bg2)', borderRight: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column', height: '100%', flexShrink: 0
    }}>
      {/* Header */}
      <div style={{
        padding: '14px 12px 10px',
        borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between'
      }}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--accent)', letterSpacing: '0.08em', fontWeight: 600 }}>
          LLM_IDE
        </span>
        <button
          onClick={addConversation}
          style={{
            width: 24, height: 24, borderRadius: 5,
            background: 'var(--bg4)', border: '1px solid var(--border2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--text2)', transition: 'all 0.15s'
          }}
          title="Nova conversa"
        >
          <Plus size={13} />
        </button>
      </div>

      {/* Conversations */}
      <div style={{ flex: 1, overflow: 'auto', padding: '6px 6px' }}>
        {conversations.map(conv => (
          <div
            key={conv.id}
            onClick={() => setActive(conv.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '7px 8px', borderRadius: 6, cursor: 'pointer',
              background: activeId === conv.id ? 'var(--bg4)' : 'transparent',
              border: activeId === conv.id ? '1px solid var(--border2)' : '1px solid transparent',
              color: activeId === conv.id ? 'var(--text)' : 'var(--text2)',
              transition: 'all 0.12s', marginBottom: 2
            }}
          >
            <MessageSquare size={12} style={{ flexShrink: 0, opacity: 0.6 }} />
            <span style={{ flex: 1, fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {conv.title}
            </span>
            {conversations.length > 1 && (
              <button
                onClick={e => { e.stopPropagation(); deleteConversation(conv.id) }}
                style={{ opacity: 0, transition: 'opacity 0.1s', color: 'var(--text3)', padding: 2 }}
                className="del-btn"
              >
                <Trash2 size={11} />
              </button>
            )}
          </div>
        ))}
      </div>

      <style>{`.del-btn:hover { opacity: 1 !important; } div:hover .del-btn { opacity: 0.5 !important; }`}</style>
    </div>
  )
}

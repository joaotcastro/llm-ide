import React, { useRef, useEffect } from 'react'
import { useChatStore } from './store/chat'
import { streamChat } from './api/client'
import Sidebar from './components/Sidebar'
import ContextPanel from './components/ContextPanel'
import Message from './components/Message'
import TokenBadge from './components/TokenBadge'
import ChatInput from './components/ChatInput'
import SwarmPanel from './components/SwarmPanel'

export default function App() {
  const {
    activeId, getConversation, addMessage, updateMessage, setLastMeta, lastMeta,
    compressionEnabled, summarizationEnabled, compressionRate,
    provider, selectedModel,
    attachedDocs, attachedFolders,
    setConversationTitle,
    contextMode,
    getConversationState, setConversationState, setConversationBackupTurns
  } = useChatStore()

  const abortRef = useRef(null)
  const streamingIdRef = useRef(null)
  const bottomRef = useRef(null)
  const isStreamingRef = useRef(false)
  const [streaming, setStreaming] = React.useState(false)

  const conv = getConversation(activeId)
  const messages = conv?.messages || []

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, messages[messages.length - 1]?.content])

  async function handleSend(text) {
    if (isStreamingRef.current) return

    // Add user message
    addMessage({ role: 'user', content: text })

    // Auto-title conversation from first user message only
    const currentConv = getConversation(activeId)
    const userMsgCount = currentConv?.messages?.filter(m => m.role === 'user').length || 0
    if (userMsgCount === 0) {
      setConversationTitle(activeId, text.slice(0, 40) + (text.length > 40 ? '…' : ''))
    }

    // Add empty assistant message
    const assistantId = addMessage({ role: 'assistant', content: '', streaming: true })
    streamingIdRef.current = assistantId

    setStreaming(true)
    isStreamingRef.current = true

    // Prepare messages for API (exclude streaming placeholder)
    const historyMessages = [
      ...messages,
      { role: 'user', content: text }
    ].map(m => ({ role: m.role, content: m.content }))

    let meta = null

    abortRef.current = streamChat({
      messages: historyMessages,
      provider,
      model: selectedModel,
      documentIds: attachedDocs.map(d => d.id),
      folderPaths: attachedFolders.map(f => f.path),
      compressionEnabled,
      summarizationEnabled,
      contextMode,
      currentState: getConversationState(activeId),
      conversationId: activeId,

      onMeta: (m) => {
        meta = m
        setLastMeta(m)
      },

      onToken: (token) => {
        updateMessage(assistantId, prev => ({
          content: (prev?.content || '') + token
        }))
      },

      onStateUpdate: (newState) => {
        setConversationState(activeId, newState)
      },

      onDone: () => {
        updateMessage(assistantId, { streaming: false })
        setStreaming(false)
        isStreamingRef.current = false
      },

      onError: (err) => {
        updateMessage(assistantId, {
          content: `❌ Erro: ${err}`,
          streaming: false,
          error: true
        })
        setStreaming(false)
        isStreamingRef.current = false
      }
    })
  }

  function handleStop() {
    abortRef.current?.abort()
    if (streamingIdRef.current) {
      updateMessage(streamingIdRef.current, { streaming: false })
    }
    setStreaming(false)
    isStreamingRef.current = false
  }

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar />

      {/* Main chat area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
        {/* Messages */}
        <div style={{ flex: 1, overflow: 'auto', padding: '8px 0' }}>
          {messages.length === 0 ? (
            <div style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              justifyContent: 'center', height: '100%', gap: 12,
              color: 'var(--text3)', fontFamily: 'var(--mono)', fontSize: 13
            }}>
              <div style={{
                fontSize: 32, fontWeight: 700, color: 'var(--border2)',
                letterSpacing: '-0.02em'
              }}>LLM_IDE</div>
              <div style={{ fontSize: 12, opacity: 0.6 }}>
                compressão · rag · routing automático
              </div>
            </div>
          ) : (
            messages.map(msg => <Message key={msg.id} msg={msg} />)
          )}
          <div ref={bottomRef} />
        </div>

        <TokenBadge meta={lastMeta} />
        <ChatInput onSend={handleSend} streaming={streaming} onStop={handleStop} />
      </div>

      <ContextPanel />
      <SwarmPanel />
    </div>
  )
}

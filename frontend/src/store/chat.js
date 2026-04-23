import { create } from 'zustand'

let msgId = 0

export const useChatStore = create((set, get) => ({
  // Conversations
  conversations: [{ id: 'default', title: 'Nova conversa', messages: [] }],
  activeId: 'default',

  // Settings
  compressionEnabled: true,
  summarizationEnabled: true,
  compressionRate: 0.5,
  provider: 'auto',
  selectedModel: null,

  // Attached context
  attachedDocs: [],
  attachedFolders: [],

  // Last response meta
  lastMeta: null,

  // Context mode: 'auto' | 'append' | 'state'
  contextMode: 'auto',

  // Swarm mode
  swarmMode: false,
  swarmAgents: [
    { id: 'architect', name: 'Architect', icon: '🏗️', role: 'system', active: true, description: 'Designs structure & schema' },
    { id: 'coder', name: 'Coder', icon: '💻', role: 'system', active: true, description: 'Writes implementation code' },
    { id: 'reviewer', name: 'Reviewer', icon: '🔍', role: 'system', active: true, description: 'Reviews & suggests fixes' },
    { id: 'qa', name: 'QA Agent', icon: '🧪', role: 'system', active: false, description: 'Tests & validates' }
  ],
  swarmResults: {},

  // Per-conversation state objects (state rewriting mode)
  conversationStates: {},

  // Models list
  availableModels: { ollama: [], kimi: [] },

  getConversation: (id) => get().conversations.find(c => c.id === (id || get().activeId)),

  addConversation: () => {
    const id = `conv_${Date.now()}`
    set(s => ({
      conversations: [...s.conversations, { id, title: 'Nova conversa', messages: [] }],
      activeId: id
    }))
    return id
  },

  setActive: (id) => set({ activeId: id }),

  deleteConversation: (id) => set(s => {
    const convs = s.conversations.filter(c => c.id !== id)
    return {
      conversations: convs.length ? convs : [{ id: 'default', title: 'Nova conversa', messages: [] }],
      activeId: convs[0]?.id || 'default'
    }
  }),

  addMessage: (msg) => {
    const id = ++msgId
    set(s => ({
      conversations: s.conversations.map(c =>
        c.id === s.activeId
          ? { ...c, messages: [...c.messages, { ...msg, id }] }
          : c
      )
    }))
    return id
  },

  updateMessage: (msgId, patch) => set(s => ({
    conversations: s.conversations.map(c =>
      c.id === s.activeId
        ? { ...c, messages: c.messages.map(m => m.id === msgId ? { ...m, ...patch } : m) }
        : c
    )
  })),

  setConversationTitle: (id, title) => set(s => ({
    conversations: s.conversations.map(c => c.id === id ? { ...c, title } : c)
  })),

  setLastMeta: (meta) => set({ lastMeta: meta }),
  setAvailableModels: (models) => set({ availableModels: models }),
  setProvider: (p) => set({ provider: p }),
  setSelectedModel: (m) => set({ selectedModel: m }),
  setCompressionEnabled: (v) => set({ compressionEnabled: v }),
  setSummarizationEnabled: (v) => set({ summarizationEnabled: v }),
  setCompressionRate: (v) => set({ compressionRate: v }),
  setContextMode: (v) => set({ contextMode: v }),

  // Swarm mode
  setSwarmMode: (v) => set({ swarmMode: v }),
  toggleSwarmAgent: (agentId) => set(s => ({
    swarmAgents: s.swarmAgents.map(a => a.id === agentId ? { ...a, active: !a.active } : a)
  })),
  setSwarmResult: (agentId, result) => set(s => ({
    swarmResults: { ...s.swarmResults, [agentId]: result }
  })),

  setConversationState: (convId, state) => set(s => ({
    conversationStates: {
      ...s.conversationStates,
      [convId]: { ...s.conversationStates[convId], state, updatedAt: Date.now() }
    }
  })),

  setConversationBackupTurns: (convId, count) => set(s => ({
    conversationStates: {
      ...s.conversationStates,
      [convId]: { ...s.conversationStates[convId], backupTurns: count }
    }
  })),

  getConversationState: (convId) => {
    return get().conversationStates[convId]?.state || null
  },

  attachDoc: (doc) => set(s => ({
    attachedDocs: s.attachedDocs.find(d => d.id === doc.id)
      ? s.attachedDocs
      : [...s.attachedDocs, doc]
  })),
  detachDoc: (id) => set(s => ({ attachedDocs: s.attachedDocs.filter(d => d.id !== id) })),

  attachFolder: (folder) => set(s => ({
    attachedFolders: s.attachedFolders.find(f => f.path === folder.path)
      ? s.attachedFolders
      : [...s.attachedFolders, folder]
  })),
  detachFolder: (path) => set(s => ({ attachedFolders: s.attachedFolders.filter(f => f.path !== path })),
}))

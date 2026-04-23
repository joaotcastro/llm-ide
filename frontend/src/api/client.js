const BASE = '/api'

export async function fetchModels() {
  const res = await fetch(`${BASE}/models/`)
  return res.json()
}

export async function uploadDocument(file) {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(`${BASE}/documents/upload`, { method: 'POST', body: form })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export async function listDocuments() {
  const res = await fetch(`${BASE}/documents/`)
  return res.json()
}

export async function deleteDocument(id) {
  await fetch(`${BASE}/documents/${id}`, { method: 'DELETE' })
}

export async function browseDirectory(path = '~') {
  const res = await fetch(`${BASE}/folders/browse?path=${encodeURIComponent(path)}`)
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export async function indexFolder(path, recursive = true) {
  const res = await fetch(`${BASE}/folders/index`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, recursive })
  })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export async function getRoutingRules() {
  const res = await fetch(`${BASE}/models/routing-rules`)
  return res.json()
}

export async function saveRoutingRules(rules) {
  const res = await fetch(`${BASE}/models/routing-rules`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rules)
  })
  return res.json()
}

/**
 * Stream chat. Calls onMeta(meta), onToken(str), onDone().
 * Returns abort controller.
 */
export function streamChat({ messages, provider, model, documentIds, folderPaths,
                              compressionEnabled, summarizationEnabled,
                              contextMode, currentState, conversationId,
                              onMeta, onToken, onStateUpdate, onDone, onError }) {
  const controller = new AbortController()

  ;(async () => {
    try {
      const res = await fetch(`${BASE}/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages,
          provider: provider || 'auto',
          model: model || null,
          document_ids: documentIds || [],
          folder_paths: folderPaths || [],
          compression_enabled: compressionEnabled ?? true,
          summarization_enabled: summarizationEnabled ?? true,
          context_mode: contextMode || 'auto',
          current_state: currentState || null,
          conversation_id: conversationId || null,
          stream: true
        })
      })

      if (!res.ok) {
        const errorText = await res.text()
        onError?.(errorText)
        onDone?.()  // Ensure onDone is called even on error
        return
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const data = JSON.parse(line.slice(6))
            if (data.type === 'meta') onMeta?.(data)
            else if (data.type === 'token') onToken?.(data.content)
            else if (data.type === 'state_update') onStateUpdate?.(data.state)
            else if (data.type === 'done') onDone?.()
            else if (data.type === 'error') {
              onError?.(data.message)
              onDone?.()  // Ensure onDone is called on stream error
            }
          } catch (e) {
            // Ignore malformed JSON lines
          }
        }
      }
      onDone?.()
    } catch (e) {
      if (e.name !== 'AbortError') {
        onError?.(e.message)
      }
      onDone?.()  // Ensure onDone is always called
    }
  })()

  return controller
}

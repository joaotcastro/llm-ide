import React, { useState, useEffect, useRef } from 'react'
import { Upload, Folder, FolderOpen, X, Settings, ChevronRight, ChevronDown,
         RefreshCw, FileText, Code, Zap, Brain } from 'lucide-react'
import { useChatStore } from '../store/chat'
import { uploadDocument, fetchModels, browseDirectory, indexFolder } from '../api/client'

function Toggle({ value, onChange, label }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
      <div
        onClick={() => onChange(!value)}
        style={{
          width: 32, height: 17, borderRadius: 9, background: value ? 'var(--accent)' : 'var(--border2)',
          position: 'relative', transition: 'background 0.2s', flexShrink: 0
        }}
      >
        <div style={{
          position: 'absolute', top: 2, left: value ? 17 : 2,
          width: 13, height: 13, borderRadius: '50%', background: 'white',
          transition: 'left 0.15s', boxShadow: '0 1px 3px rgba(0,0,0,0.4)'
        }} />
      </div>
      <span style={{ fontSize: 12, color: 'var(--text2)' }}>{label}</span>
    </label>
  )
}

function FolderBrowser({ onSelect, onClose }) {
  const [path, setPath] = useState('~')
  const [contents, setContents] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => { navigate(path) }, [])

  async function navigate(p) {
    setLoading(true)
    try {
      const data = await browseDirectory(p)
      setContents(data)
      setPath(data.current)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100
    }}>
      <div style={{
        width: 480, maxHeight: '70vh', background: 'var(--bg2)',
        border: '1px solid var(--border2)', borderRadius: 10,
        display: 'flex', flexDirection: 'column', overflow: 'hidden'
      }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Folder size={14} style={{ color: 'var(--accent)' }} />
          <span style={{ flex: 1, fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {path}
          </span>
          <button onClick={onClose} style={{ color: 'var(--text3)' }}><X size={14} /></button>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: 8 }}>
          {contents?.parent && (
            <div
              onClick={() => navigate(contents.parent)}
              style={{ padding: '6px 10px', cursor: 'pointer', borderRadius: 5, color: 'var(--text3)', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <ChevronRight size={12} style={{ transform: 'rotate(180deg)' }} /> ..
            </div>
          )}
          {loading ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--text3)' }}>
              <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} />
            </div>
          ) : contents?.entries?.map(entry => (
            <div
              key={entry.path}
              onClick={() => entry.is_dir ? navigate(entry.path) : null}
              style={{
                padding: '6px 10px', cursor: entry.is_dir ? 'pointer' : 'default',
                borderRadius: 5, fontSize: 12,
                color: entry.is_dir ? 'var(--text)' : 'var(--text3)',
                display: 'flex', alignItems: 'center', gap: 6,
                background: 'transparent', transition: 'background 0.1s'
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              {entry.is_dir ? <Folder size={12} style={{ color: 'var(--warn)' }} /> : <FileText size={12} />}
              <span style={{ flex: 1 }}>{entry.name}</span>
              {entry.is_dir && (
                <button
                  onClick={e => { e.stopPropagation(); onSelect(entry.path, entry.name) }}
                  style={{
                    fontSize: 10, padding: '2px 7px', borderRadius: 4,
                    background: 'rgba(0,212,170,0.1)', color: 'var(--accent)',
                    border: '1px solid rgba(0,212,170,0.2)', fontFamily: 'var(--mono)'
                  }}
                >
                  indexar
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

import StateViewer from './StateViewer'

export default function ContextPanel() {
  const {
    attachedDocs, attachedFolders, attachDoc, detachDoc, attachFolder, detachFolder,
    compressionEnabled, setCompressionEnabled, summarizationEnabled, setSummarizationEnabled,
    compressionRate, setCompressionRate,
    provider, setProvider, selectedModel, setSelectedModel,
    availableModels, setAvailableModels
  } = useChatStore()

  const [showFolderBrowser, setShowFolderBrowser] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [indexingFolder, setIndexingFolder] = useState(null)
  const [section, setSection] = useState({ context: true, model: true, compression: true })
  const fileRef = useRef()

  useEffect(() => {
    fetchModels().then(setAvailableModels).catch(() => {})
  }, [])

  async function handleFileUpload(e) {
    const files = Array.from(e.target.files)
    setUploading(true)
    for (const file of files) {
      try {
        const doc = await uploadDocument(file)
        attachDoc(doc)
      } catch (err) {
        console.error('Upload failed:', err)
      }
    }
    setUploading(false)
    e.target.value = ''
  }

  async function handleFolderSelect(path, name) {
    setShowFolderBrowser(false)
    setIndexingFolder(path)
    try {
      const result = await indexFolder(path)
      attachFolder({ path, name, ...result })
    } catch (e) {
      console.error(e)
    } finally {
      setIndexingFolder(null)
    }
  }

  function toggleSection(key) {
    setSection(s => ({ ...s, [key]: !s[key] }))
  }

  const allModels = [
    ...availableModels.ollama.map(m => ({ ...m, label: m.id })),
    ...availableModels.kimi.map(m => ({ ...m, label: m.id }))
  ]

  function SectionHeader({ id, icon: Icon, label }) {
    return (
      <div
        onClick={() => toggleSection(id)}
        style={{
          display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer',
          padding: '8px 0', color: 'var(--text2)', userSelect: 'none'
        }}
      >
        <Icon size={12} />
        <span style={{ flex: 1, fontSize: 11, fontFamily: 'var(--mono)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{label}</span>
        <ChevronDown size={12} style={{ transform: section[id] ? 'none' : 'rotate(-90deg)', transition: 'transform 0.15s' }} />
      </div>
    )
  }

  return (
    <div style={{
      width: 240, background: 'var(--bg2)', borderLeft: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column', height: '100%', overflow: 'auto'
    }}>
      <div style={{ padding: '12px 14px 8px', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--text3)', letterSpacing: '0.08em' }}>CONTEXTO & MODELOS</span>
      </div>

      <div style={{ flex: 1, padding: '8px 14px', overflow: 'auto' }}>

        {/* === CONTEXT SECTION === */}
        <SectionHeader id="context" icon={FileText} label="Contexto" />
        {section.context && (
          <div style={{ marginBottom: 16 }}>
            {/* Document upload */}
            <input ref={fileRef} type="file" multiple accept=".pdf,.txt,.md,.py,.js,.ts,.json,.docx,.yaml,.yml"
              onChange={handleFileUpload} style={{ display: 'none' }} />

            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              <button
                onClick={() => fileRef.current.click()}
                disabled={uploading}
                style={{
                  flex: 1, padding: '6px 8px', borderRadius: 6,
                  background: 'var(--bg4)', border: '1px solid var(--border2)',
                  color: 'var(--text2)', fontSize: 11, display: 'flex',
                  alignItems: 'center', justifyContent: 'center', gap: 5,
                  transition: 'all 0.15s'
                }}
              >
                <Upload size={11} />
                {uploading ? 'A carregar...' : 'Upload doc'}
              </button>
              <button
                onClick={() => setShowFolderBrowser(true)}
                disabled={!!indexingFolder}
                style={{
                  flex: 1, padding: '6px 8px', borderRadius: 6,
                  background: 'var(--bg4)', border: '1px solid var(--border2)',
                  color: 'var(--text2)', fontSize: 11, display: 'flex',
                  alignItems: 'center', justifyContent: 'center', gap: 5,
                  transition: 'all 0.15s'
                }}
              >
                <FolderOpen size={11} />
                {indexingFolder ? 'A indexar...' : 'Pasta'}
              </button>
            </div>

            {/* Attached docs */}
            {attachedDocs.map(doc => (
              <div key={doc.id} style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px',
                background: 'var(--bg3)', border: '1px solid var(--border)',
                borderRadius: 6, marginBottom: 4, fontSize: 11
              }}>
                <FileText size={10} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text)' }}>{doc.name}</span>
                <span style={{ color: 'var(--text3)', fontFamily: 'var(--mono)', fontSize: 10 }}>{(doc.tokens || 0).toLocaleString()}t</span>
                <button onClick={() => detachDoc(doc.id)} style={{ color: 'var(--text3)' }}><X size={10} /></button>
              </div>
            ))}

            {/* Attached folders */}
            {attachedFolders.map(folder => (
              <div key={folder.path} style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px',
                background: 'var(--bg3)', border: '1px solid rgba(255,179,71,0.2)',
                borderRadius: 6, marginBottom: 4, fontSize: 11
              }}>
                <Folder size={10} style={{ color: 'var(--warn)', flexShrink: 0 }} />
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text)' }}>{folder.name}</span>
                <span style={{ color: 'var(--text3)', fontFamily: 'var(--mono)', fontSize: 10 }}>{folder.indexed || 0}f</span>
                <button onClick={() => detachFolder(folder.path)} style={{ color: 'var(--text3)' }}><X size={10} /></button>
              </div>
            ))}

            {attachedDocs.length === 0 && attachedFolders.length === 0 && (
              <div style={{ color: 'var(--text3)', fontSize: 11, padding: '4px 2px', fontStyle: 'italic' }}>
                Sem contexto anexado
              </div>
            )}
          </div>
        )}

        {/* === MODEL SECTION === */}
        <SectionHeader id="model" icon={Brain} label="Modelo" />
        {section.model && (
          <div style={{ marginBottom: 16 }}>
            {/* Provider selector */}
            <div style={{ display: 'flex', gap: 4, marginBottom: 10 }}>
              {['auto', 'kimi', 'ollama'].map(p => (
                <button
                  key={p}
                  onClick={() => setProvider(p)}
                  style={{
                    flex: 1, padding: '5px 4px', borderRadius: 5, fontSize: 11,
                    fontFamily: 'var(--mono)',
                    background: provider === p ? (p === 'kimi' ? 'rgba(108,143,255,0.2)' : p === 'ollama' ? 'rgba(255,124,77,0.2)' : 'rgba(0,212,170,0.15)') : 'var(--bg4)',
                    border: `1px solid ${provider === p ? (p === 'kimi' ? 'var(--kimi)' : p === 'ollama' ? 'var(--ollama)' : 'var(--accent)') : 'var(--border)'}`,
                    color: provider === p ? (p === 'kimi' ? 'var(--kimi)' : p === 'ollama' ? 'var(--ollama)' : 'var(--accent)') : 'var(--text3)',
                    transition: 'all 0.15s'
                  }}
                >
                  {p}
                </button>
              ))}
            </div>

            {/* Model select */}
            {allModels.length > 0 && (
              <select
                value={selectedModel || ''}
                onChange={e => setSelectedModel(e.target.value || null)}
                style={{
                  width: '100%', padding: '6px 8px', borderRadius: 6,
                  background: 'var(--bg3)', border: '1px solid var(--border)',
                  color: 'var(--text2)', fontSize: 11, fontFamily: 'var(--mono)'
                }}
              >
                <option value="">auto (routing)</option>
                {availableModels.ollama.map(m => (
                  <option key={m.id} value={m.id}>🦙 {m.id}</option>
                ))}
                {availableModels.kimi.map(m => (
                  <option key={m.id} value={m.id}>🌙 {m.id}</option>
                ))}
              </select>
            )}

            {allModels.length === 0 && (
              <div style={{ color: 'var(--text3)', fontSize: 11, fontStyle: 'italic' }}>
                Inicie o Ollama ou configure KIMI_API_KEY
              </div>
            )}
          </div>
        )}

        {/* === COMPRESSION SECTION === */}
        <SectionHeader id="compression" icon={Zap} label="Compressão" />
        {section.compression && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
            <Toggle value={compressionEnabled} onChange={setCompressionEnabled} label="LLMLingua-2" />
            <Toggle value={summarizationEnabled} onChange={setSummarizationEnabled} label="Sumarização" />

            {compressionEnabled && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 11, color: 'var(--text3)' }}>Taxa compressão</span>
                  <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--accent)' }}>
                    {Math.round((1 - compressionRate) * 100)}% redução
                  </span>
                </div>
                <input
                  type="range" min="0.2" max="0.9" step="0.05"
                  value={compressionRate}
                  onChange={e => setCompressionRate(parseFloat(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--accent)' }}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {showFolderBrowser && (
        <FolderBrowser onSelect={handleFolderSelect} onClose={() => setShowFolderBrowser(false)} />
      )}

      <StateViewer />
    </div>
  )
}

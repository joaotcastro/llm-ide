import React from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'

function CodeBlock({ language, children }) {
  return (
    <SyntaxHighlighter
      style={oneDark}
      language={language || 'text'}
      PreTag="div"
      customStyle={{
        margin: '8px 0',
        borderRadius: 6,
        fontSize: 12.5,
        border: '1px solid var(--border)',
        background: '#0d0d10'
      }}
    >
      {String(children).replace(/\n$/, '')}
    </SyntaxHighlighter>
  )
}

export default function Message({ msg }) {
  const isUser = msg.role === 'user'
  const isStreaming = msg.streaming

  return (
    <div style={{
      display: 'flex',
      flexDirection: isUser ? 'row-reverse' : 'row',
      gap: 10,
      padding: '12px 16px',
      animation: 'fadeIn 0.15s ease',
      alignItems: 'flex-start'
    }}>
      {/* Avatar */}
      <div style={{
        width: 28, height: 28, borderRadius: 6, flexShrink: 0,
        background: isUser ? 'var(--bg4)' : 'rgba(0,212,170,0.1)',
        border: `1px solid ${isUser ? 'var(--border2)' : 'rgba(0,212,170,0.25)'}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 11, fontFamily: 'var(--mono)', color: isUser ? 'var(--text3)' : 'var(--accent)',
        fontWeight: 600
      }}>
        {isUser ? 'u' : 'ai'}
      </div>

      {/* Content */}
      <div style={{
        maxWidth: '75%',
        background: isUser ? 'var(--bg3)' : 'transparent',
        border: isUser ? '1px solid var(--border)' : 'none',
        borderRadius: 8,
        padding: isUser ? '8px 12px' : '0',
        color: 'var(--text)',
        fontSize: 14,
        lineHeight: 1.65
      }}>
        {isUser ? (
          <span style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</span>
        ) : (
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              code({ node, inline, className, children, ...props }) {
                const match = /language-(\w+)/.exec(className || '')
                return !inline
                  ? <CodeBlock language={match?.[1]}>{children}</CodeBlock>
                  : <code style={{
                      fontFamily: 'var(--mono)', fontSize: '0.9em',
                      background: 'var(--bg4)', padding: '1px 5px',
                      borderRadius: 4, color: 'var(--accent)'
                    }} {...props}>{children}</code>
              },
              p: ({ children }) => <p style={{ marginBottom: 8 }}>{children}</p>,
              ul: ({ children }) => <ul style={{ paddingLeft: 18, marginBottom: 8 }}>{children}</ul>,
              ol: ({ children }) => <ol style={{ paddingLeft: 18, marginBottom: 8 }}>{children}</ol>,
              li: ({ children }) => <li style={{ marginBottom: 2 }}>{children}</li>,
              h1: ({ children }) => <h1 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8, color: 'var(--text)' }}>{children}</h1>,
              h2: ({ children }) => <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 6, color: 'var(--text)' }}>{children}</h2>,
              h3: ({ children }) => <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>{children}</h3>,
              blockquote: ({ children }) => (
                <blockquote style={{
                  borderLeft: '3px solid var(--accent)', paddingLeft: 12,
                  color: 'var(--text2)', margin: '8px 0', fontStyle: 'italic'
                }}>{children}</blockquote>
              ),
              table: ({ children }) => (
                <div style={{ overflowX: 'auto', marginBottom: 8 }}>
                  <table style={{ borderCollapse: 'collapse', fontSize: 13, width: '100%' }}>{children}</table>
                </div>
              ),
              th: ({ children }) => <th style={{ border: '1px solid var(--border)', padding: '4px 8px', background: 'var(--bg3)', textAlign: 'left' }}>{children}</th>,
              td: ({ children }) => <td style={{ border: '1px solid var(--border)', padding: '4px 8px' }}>{children}</td>,
            }}
          >
            {msg.content || ''}
          </ReactMarkdown>
        )}

        {isStreaming && (
          <span style={{
            display: 'inline-block', width: 7, height: 14,
            background: 'var(--accent)', borderRadius: 2, marginLeft: 2,
            animation: 'pulse 0.8s ease infinite', verticalAlign: 'text-bottom'
          }} />
        )}
      </div>
    </div>
  )
}

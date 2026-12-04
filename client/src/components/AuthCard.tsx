import type { ReactNode } from 'react'

// Centered card used by the small auth pages (forgot / reset password)
export default function AuthCard({ title, subtitle, dir, children }: { title: string; subtitle?: string; dir: 'rtl' | 'ltr'; children: ReactNode }) {
  return (
    <div dir={dir} style={{ backgroundColor: '#F7F2E8', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', boxSizing: 'border-box' }}>
      <div style={{ width: '100%', maxWidth: 420, backgroundColor: '#fff', border: '1.5px solid #e0dbd0', borderRadius: 16, padding: '28px', boxSizing: 'border-box', boxShadow: '0 10px 34px rgba(45,74,30,0.08)' }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 28, fontWeight: 700, color: '#2D4A1E' }}>Souq</span>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 28, fontWeight: 700, color: '#5C8A2E' }}>na</span>
          <h1 style={{ fontFamily: 'Georgia, serif', fontSize: 23, color: '#1A2E0E', margin: '18px 0 6px' }}>{title}</h1>
          {subtitle && <p style={{ color: '#7a8a6e', fontSize: 14, margin: 0, lineHeight: 1.6 }}>{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  )
}

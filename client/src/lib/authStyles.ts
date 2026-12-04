// Shared styles for the small auth and account forms
export const authInput: React.CSSProperties = {
  width: '100%', minHeight: 44, padding: '10px 12px', borderRadius: 10, border: '1.5px solid #e0dbd0',
  fontSize: 15, boxSizing: 'border-box', fontFamily: 'inherit',
}
export const authLabel: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 700, color: '#1A2E0E', marginBottom: 6 }
export const authButton = (busy: boolean): React.CSSProperties => ({
  width: '100%', minHeight: 46, backgroundColor: busy ? '#7a9d58' : '#5C8A2E', color: '#fff', border: 'none', borderRadius: 10,
  fontSize: 15, fontWeight: 700, cursor: busy ? 'default' : 'pointer',
})
export const alertBox = (kind: 'error' | 'success'): React.CSSProperties => ({
  backgroundColor: kind === 'error' ? '#fee2e2' : '#EBF2DE', color: kind === 'error' ? '#991b1b' : '#2D4A1E',
  border: `1px solid ${kind === 'error' ? '#fecaca' : '#c5dca0'}`, borderRadius: 10, padding: '11px 13px', fontSize: 14, marginBottom: 16, lineHeight: 1.5,
})

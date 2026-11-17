/**
 * Where a listing's details and photos come from: one small, muted line at the foot of a page that
 * opens on tap. It's there for anyone who wants it, and never competes with the page itself.
 */
export default function SourceNote({ label = 'Sources', children }) {
  return (
    <details className="src-note">
      <summary>{label}</summary>
      <div className="src-note-body">{children}</div>
    </details>
  )
}

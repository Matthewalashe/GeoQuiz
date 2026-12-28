import { Link } from 'react-router-dom'
import { EmptyState } from './ui/index.jsx'

export default function NotFound() {
  return (
    <EmptyState noIndex mark title="This page took a wrong turn" action={
      <div className="ui-row">
        <Link className="ui-btn ui-btn--primary" to="/">Go home</Link>
        <Link className="ui-btn" to="/explore">Explore Nigeria</Link>
      </div>
    }>
      The link may be old or mistyped. Lagos is still out there.
    </EmptyState>
  )
}

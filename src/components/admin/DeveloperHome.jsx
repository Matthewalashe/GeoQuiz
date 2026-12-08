import { useEffect, useState } from 'react'
import { TaskListLtrRegular, MoneyRegular, MailRegular, CopyRegular, ShareRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { developerDashboard, developerLinks, myDeveloperTasks } from '../../lib/developers.js'
import { KpiStrip } from '../DeveloperTasks.jsx'
import { copyText, shareLink } from '../../lib/share.js'
import '../developer.css'

const money = (n) => `₦${Number(n || 0).toLocaleString('en-NG', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`
const due = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) : '')

/** A business developer's first page: this month, what's next, what's due to them, their link, and where everything is. */
export default function DeveloperHome({ name, go, mail, unread = 0 }) {
  const [tasks, setTasks] = useState(null)
  const [earn, setMoney] = useState(null)
  useEffect(() => {
    myDeveloperTasks().then(setTasks).catch(() => setTasks({ developer: true, tasks: [] }))
    developerDashboard().then(setMoney).catch(() => setMoney({}))
  }, [])

  const open = (tasks?.tasks || []).filter((t) => t.status === 'todo' || t.status === 'doing')
  const late = open.filter((t) => t.overdue).length
  const links = earn?.code ? developerLinks(earn.code, window.location.origin) : null

  return (
    <div className="dvt dvh">
      <section className="dv-card dvh-hello">
        <h3>Hello{name ? `, ${name}` : ''}</h3>
        <p className="dv-muted">{!tasks ? 'Loading your day…' : open.length ? `You have ${open.length} open ${open.length === 1 ? 'task' : 'tasks'}${late ? `, ${late} overdue` : ''}.` : 'You’re all caught up.'}</p>
      </section>

      <div className="dvh-tiles">
        <button type="button" className="dv-card dvh-tile" onClick={() => go('dev_tasks')}>
          <i><TaskListLtrRegular /></i><span><small>Tasks</small><b>{tasks ? open.length : '…'} open</b></span><ChevronRightRegular />
        </button>
        <button type="button" className="dv-card dvh-tile" onClick={() => go('dev_earnings')}>
          <i><MoneyRegular /></i><span><small>Due to you</small><b>{earn ? money(earn.owed) : '…'}</b></span><ChevronRightRegular />
        </button>
        {mail && (
          <button type="button" className="dv-card dvh-tile" onClick={() => go('mail')}>
            <i><MailRegular /></i><span><small>Mail</small><b>{unread ? `${unread} unread` : 'Inbox'}</b></span><ChevronRightRegular />
          </button>
        )}
      </div>

      {tasks?.month && (
        <section className="dv-card">
          <h3>This month</h3>
          <KpiStrip k={tasks.month} />
        </section>
      )}

      {open.length > 0 && (
        <section className="dv-card">
          <div className="dvt-head"><h3>Next up</h3><button type="button" className="ui-btn" onClick={() => go('dev_tasks')}>All tasks</button></div>
          <ul className="dvh-next">
            {open.slice(0, 3).map((t) => (
              <li key={t.id}><b>{t.title}</b><small className={t.overdue ? 'late' : ''}>{t.due_on ? (t.overdue ? `Overdue, was due ${due(t.due_on)}` : `Due ${due(t.due_on)}`) : 'No due date'}{t.status === 'doing' ? ' · In progress' : ''}</small></li>
            ))}
          </ul>
        </section>
      )}

      {links && (
        <section className="dv-card" aria-label="Your code and links">
          <div className="dv-code"><small>Your code</small><b>{earn.code}</b></div>
          {[[links.shop, 'Open your shop on Wanda', 'Link for shops'], [links.event, 'Create your event on Wanda', 'Link for events']].map(([url, text, label]) => (
            <div className="dv-link" key={url}>
              <div><b>{label}</b><span>{url.replace(/^https?:\/\//, '')}</span></div>
              <button type="button" className="dv-icon" aria-label={`Copy the ${label.toLowerCase()}`} onClick={() => copyText(url, 'Link copied')}><CopyRegular /></button>
              <button type="button" className="dv-icon" aria-label={`Share the ${label.toLowerCase()}`} onClick={() => shareLink({ title: 'Wanda', text, url })}><ShareRegular /></button>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}

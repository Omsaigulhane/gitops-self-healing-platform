const statusLabels = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  DONE: 'Done',
};

export default function TaskCard({ task, busy, onEdit, onStatusChange, onDelete }) {
  return (
    <article className={`task-card ${task.status === 'DONE' ? 'task-card-done' : ''}`}>
      <div className="task-card-top">
        <span className={`status-dot status-${task.status.toLowerCase().replace('_', '-')}`} aria-hidden="true" />
        <select
          className={`status-select status-${task.status.toLowerCase().replace('_', '-')}`}
          aria-label={`Status for ${task.title}`}
          value={task.status}
          onChange={(event) => onStatusChange(task, event.target.value)}
          disabled={busy}
        >
          {Object.entries(statusLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <span className="task-id">#{String(task.id).padStart(3, '0')}</span>
      </div>

      <h3>{task.title}</h3>
      {task.description ? <p className="task-description">{task.description}</p> : <p className="task-description muted">No description</p>}

      <div className="task-card-bottom">
        <span className="task-date">
          {task.created_at ? new Date(task.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Just now'}
        </span>
        <div className="task-actions">
          <button className="icon-button" type="button" onClick={() => onEdit(task)} disabled={busy} aria-label={`Edit ${task.title}`} title="Edit task">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m13.8 3.2 3 3-9.9 9.9-4 .9.9-4 10-9.8Zm-1.1 1.1 3 3M3 17h14" /></svg>
          </button>
          <button className="icon-button danger-action" type="button" onClick={() => onDelete(task)} disabled={busy} aria-label={`Delete ${task.title}`} title="Delete task">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 6h11m-9.5 0 .6 10h6.8l.6-10M8 6V4h4v2m-3 3v4m2-4v4" /></svg>
          </button>
        </div>
      </div>
      {busy && <div className="task-pending" aria-label="Saving task" />}
    </article>
  );
}

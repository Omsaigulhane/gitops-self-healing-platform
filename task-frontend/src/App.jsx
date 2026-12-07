import { useCallback, useEffect, useState } from 'react';
import {
  createTask,
  deleteTask,
  getHealth,
  getReadiness,
  getTasks,
  updateTask,
} from './api/tasks.js';
import TaskCard from './components/TaskCard.jsx';
import TaskForm from './components/TaskForm.jsx';

const connectionLabels = {
  checking: 'Checking connection',
  online: 'API connected',
  database: 'Database unavailable',
  offline: 'API unavailable',
};

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pendingTaskId, setPendingTaskId] = useState(null);
  const [connection, setConnection] = useState('checking');
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    const [healthResult, readyResult, tasksResult] = await Promise.allSettled([
      getHealth(),
      getReadiness(),
      getTasks(),
    ]);

    if (healthResult.status === 'rejected') {
      setConnection('offline');
    } else if (readyResult.status === 'rejected') {
      setConnection(readyResult.reason.code === 'DATABASE_UNAVAILABLE' ? 'database' : 'offline');
    } else {
      setConnection('online');
    }

    if (tasksResult.status === 'fulfilled') {
      setTasks(tasksResult.value);
    } else {
      setError(tasksResult.reason.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  function openCreateForm() {
    setEditingTask(null);
    setFormOpen(true);
    setError('');
  }

  async function saveTask(fields) {
    setSaving(true);
    setError('');
    try {
      if (editingTask) {
        const updated = await updateTask(editingTask.id, fields);
        setTasks((current) => current.map((task) => task.id === updated.id ? updated : task));
      } else {
        const created = await createTask(fields);
        setTasks((current) => [created, ...current]);
      }
      setConnection('online');
      setFormOpen(false);
      setEditingTask(null);
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.code === 'NETWORK_ERROR') setConnection('offline');
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(task, status) {
    setPendingTaskId(task.id);
    setError('');
    try {
      const updated = await updateTask(task.id, { status });
      setTasks((current) => current.map((item) => item.id === updated.id ? updated : item));
      setConnection('online');
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.code === 'NETWORK_ERROR') setConnection('offline');
    } finally {
      setPendingTaskId(null);
    }
  }

  async function removeTask(task) {
    const confirmed = window.confirm(`Delete “${task.title}”? This cannot be undone.`);
    if (!confirmed) return;

    setPendingTaskId(task.id);
    setError('');
    try {
      await deleteTask(task.id);
      setTasks((current) => current.filter((item) => item.id !== task.id));
      setConnection('online');
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.code === 'NETWORK_ERROR') setConnection('offline');
    } finally {
      setPendingTaskId(null);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Taskboard home">
          <span className="brand-mark"><span /><span /><span /></span>
          <span>taskboard<span className="brand-period">.</span></span>
        </a>
        <div className="topbar-right">
          <span className={`connection connection-${connection}`} role="status">
            <span className="connection-dot" />{connectionLabels[connection]}
          </span>
          <span className="topbar-divider" />
          <span className="workspace-label">PERSONAL WORKSPACE</span>
        </div>
      </header>

      <main id="top" className="main-content">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">YOUR WORKSPACE <span className="eyebrow-line" /></p>
            <h1>Make room for<br /><span>what matters.</span></h1>
            <p className="welcome-copy">A clear view of your work, one task at a time.</p>
          </div>
          <div className="welcome-note" aria-hidden="true">
            <span className="note-spark">✳</span>
            <span>Small steps.<br />Steady progress.</span>
          </div>
        </section>

        <section className="workspace-grid" aria-label="Task workspace">
          <div className="task-panel">
            <div className="panel-heading">
              <div>
                <div className="section-title-row"><span className="section-index">01</span><h2>Your tasks</h2></div>
                <p className="section-subtitle">Keep your next steps close.</p>
              </div>
              <button className="button button-primary add-button" type="button" onClick={openCreateForm} disabled={loading || saving || pendingTaskId !== null}>
                <span className="plus-mark">+</span> New task
              </button>
            </div>

            <div className="task-summary">
              <span>{loading ? 'Loading tasks…' : `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`}</span>
              <button className="refresh-button" type="button" onClick={loadTasks} disabled={loading || saving || pendingTaskId !== null}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.2 7A6.5 6.5 0 0 0 4.7 5.2L3 7m0-4v4h4m-3.2 6A6.5 6.5 0 0 0 15.3 14.8L17 13m0 4v-4h-4" /></svg>
                Refresh
              </button>
            </div>

            {error && <div className="error-banner" role="alert"><span className="error-icon">!</span><span>{error}</span></div>}

            {loading ? (
              <div className="loading-state" role="status"><span className="spinner" />Loading your tasks</div>
            ) : error && tasks.length === 0 ? (
              <div className="load-error-state">
                <h3>Tasks are unavailable.</h3>
                <p>Check the connection, then try again.</p>
                <button className="button button-outline" type="button" onClick={loadTasks}>Try again</button>
              </div>
            ) : tasks.length === 0 ? (
              <div className="empty-state">
                <div className="empty-illustration" aria-hidden="true"><span className="empty-sun" /><span className="empty-card empty-card-back" /><span className="empty-card empty-card-front"><i /><i /><i /></span></div>
                <h3>A fresh start.</h3>
                <p>Nothing on your list yet. Add a task and make today count.</p>
                <button className="button button-outline" type="button" onClick={openCreateForm} disabled={saving}>Create your first task <span>↗</span></button>
              </div>
            ) : (
              <div className="task-list">
                {tasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    busy={pendingTaskId === task.id || saving}
                    onEdit={(selected) => { setEditingTask(selected); setFormOpen(true); setError(''); }}
                    onStatusChange={changeStatus}
                    onDelete={removeTask}
                  />
                ))}
              </div>
            )}
          </div>

          <aside className="side-panel">
            {formOpen ? (
              <TaskForm
                key={editingTask?.id ?? 'new-task'}
                task={editingTask}
                saving={saving}
                onSave={saveTask}
                onCancel={() => { setFormOpen(false); setEditingTask(null); }}
              />
            ) : (
              <div className="focus-panel">
                <p className="eyebrow">A LITTLE PERSPECTIVE</p>
                <div className="focus-art" aria-hidden="true"><span className="focus-orbit orbit-one" /><span className="focus-orbit orbit-two" /><span className="focus-star">✳</span><span className="focus-core" /></div>
                <h2>Progress<br />over perfect.</h2>
                <p>Choose one thing to move forward. The rest can wait its turn.</p>
                <button className="text-button" type="button" onClick={openCreateForm} disabled={loading || saving || pendingTaskId !== null}>Add a task <span>↗</span></button>
                <span className="focus-number">01 <i> / A GOOD PLACE TO BEGIN</i></span>
              </div>
            )}
            <div className="side-footer"><span className="side-footer-mark">✳</span><span>Make progress visible.</span></div>
          </aside>
        </section>
      </main>

      <footer className="page-footer"><span>TASKBOARD <i>·</i> BUILT FOR THE NEXT STEP</span><span>Simple by design.</span></footer>
    </div>
  );
}

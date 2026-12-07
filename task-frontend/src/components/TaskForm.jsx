import { useEffect, useState } from 'react';

export default function TaskForm({ task, saving, onSave, onCancel }) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');

  useEffect(() => {
    setTitle(task?.title ?? '');
    setDescription(task?.description ?? '');
  }, [task]);

  function handleSubmit(event) {
    event.preventDefault();
    onSave({ title: title.trim(), description });
  }

  return (
    <form className="task-form" onSubmit={handleSubmit}>
      <div className="form-heading">
        <div>
          <p className="eyebrow">{task ? 'TASK DETAILS' : 'NEW TASK'}</p>
          <h2>{task ? 'Edit task' : 'What needs doing?'}</h2>
        </div>
        <span className="form-step">01 <span>/ 01</span></span>
      </div>

      <label className="field-label" htmlFor="task-title">Title <span>Required</span></label>
      <input
        autoFocus
        id="task-title"
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="e.g. Review the deployment plan"
        maxLength={200}
        required
        disabled={saving}
      />
      <div className="field-meta"><span>Keep it clear and specific.</span><span>{title.length}/200</span></div>

      <label className="field-label description-label" htmlFor="task-description">Description <span>Optional</span></label>
      <textarea
        id="task-description"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        placeholder="Add a little context or a next step..."
        rows={3}
        disabled={saving}
      />

      <div className="form-actions">
        <button className="button button-quiet" type="button" onClick={onCancel} disabled={saving}>Cancel</button>
        <button className="button button-primary" type="submit" disabled={saving || !title.trim()}>
          {saving ? 'Saving…' : task ? 'Save changes' : 'Add task'}
        </button>
      </div>
    </form>
  );
}

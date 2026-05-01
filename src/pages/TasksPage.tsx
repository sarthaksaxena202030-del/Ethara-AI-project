// TasksPage — shows all tasks visible to the current user
// Admins see all tasks and can edit fully; Members see their assigned tasks and can update status only
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import type { Task, Project } from '../lib/database.types';
import Modal from '../components/Modal';
import { CheckCircle, Circle, Clock, Calendar, Flag, FolderKanban, AlertTriangle } from 'lucide-react';

// Status display configuration
const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
  todo: { label: 'To Do', color: 'text-slate-600', bg: 'bg-slate-100' },
  in_progress: { label: 'In Progress', color: 'text-blue-600', bg: 'bg-blue-50' },
  done: { label: 'Done', color: 'text-green-600', bg: 'bg-green-50' },
};

// Priority badge color
const priorityColor: Record<string, string> = {
  low: 'text-green-600 bg-green-50',
  medium: 'text-amber-600 bg-amber-50',
  high: 'text-red-600 bg-red-50',
};

export default function TasksPage() {
  const { profile } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Map<string, Project>>(new Map());
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [updateTask, setUpdateTask] = useState<Task | null>(null);

  const isAdmin = profile?.role === 'admin';
  const today = new Date().toISOString().split('T')[0];

  async function loadTasks() {
    setLoading(true);
    // RLS will automatically limit tasks to what this user can see
    const { data: taskData } = await supabase
      .from('tasks')
      .select('*')
      .order('due_date', { ascending: true, nullsFirst: false });

    const allTasks = (taskData || []) as Task[];

    // Collect unique project IDs to fetch project names
    const projectIds = [...new Set(allTasks.map(t => t.project_id))];
    if (projectIds.length > 0) {
      const { data: projectData } = await supabase
        .from('projects')
        .select('*')
        .in('id', projectIds);
      const pMap = new Map<string, Project>();
      (projectData || []).forEach((p: Project) => pMap.set(p.id, p));
      setProjects(pMap);
    }

    setTasks(allTasks);
    setLoading(false);
  }

  useEffect(() => { loadTasks(); }, []);

  // Apply status filter
  const filteredTasks = filterStatus === 'all' ? tasks : tasks.filter(t => t.status === filterStatus);

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-slate-400 text-sm">Loading tasks...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-slate-800">
          {isAdmin ? 'All Tasks' : 'My Tasks'}
        </h2>
        <p className="text-slate-500 text-sm mt-0.5">
          {isAdmin
            ? 'Overview of all tasks across projects'
            : 'Tasks assigned to you — update the status as you progress'}
        </p>
      </div>

      {/* Status filter tabs */}
      <div className="flex gap-1 mb-5 bg-slate-100 p-1 rounded-lg w-fit">
        {['all', 'todo', 'in_progress', 'done'].map(s => (
          <button
            key={s}
            onClick={() => setFilterStatus(s)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors capitalize ${
              filterStatus === s
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {s === 'all' ? 'All' : s === 'in_progress' ? 'In Progress' : s === 'todo' ? 'To Do' : 'Done'}
            <span className="ml-1 text-slate-400">
              {s === 'all' ? tasks.length : tasks.filter(t => t.status === s).length}
            </span>
          </button>
        ))}
      </div>

      {/* Empty state */}
      {filteredTasks.length === 0 && (
        <div className="text-center py-12 text-slate-400">
          <CheckCircle className="w-10 h-10 mx-auto mb-2 opacity-40" />
          <p className="font-medium">No tasks found</p>
          {!isAdmin && <p className="text-sm mt-1">You have no assigned tasks yet.</p>}
        </div>
      )}

      {/* Tasks list */}
      <div className="space-y-2">
        {filteredTasks.map(task => {
          const isOverdue = task.due_date && task.due_date < today && task.status !== 'done';
          const project = projects.get(task.project_id);

          return (
            <div
              key={task.id}
              className={`bg-white border rounded-xl p-4 hover:shadow-sm transition-shadow ${
                isOverdue ? 'border-red-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start gap-3">
                {/* Status indicator icon */}
                <div className={`mt-0.5 flex-shrink-0 ${statusConfig[task.status].color}`}>
                  {task.status === 'done' ? (
                    <CheckCircle className="w-4 h-4" />
                  ) : task.status === 'in_progress' ? (
                    <Clock className="w-4 h-4" />
                  ) : (
                    <Circle className="w-4 h-4" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-800">{task.title}</p>
                  {task.description && (
                    <p className="text-sm text-slate-500 mt-0.5 line-clamp-1">{task.description}</p>
                  )}

                  {/* Tags row */}
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusConfig[task.status].bg} ${statusConfig[task.status].color}`}>
                      {statusConfig[task.status].label}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1 ${priorityColor[task.priority]}`}>
                      <Flag className="w-3 h-3" /> {task.priority}
                    </span>
                    {project && (
                      <span className="text-xs flex items-center gap-1 text-slate-400">
                        <FolderKanban className="w-3 h-3" /> {project.title}
                      </span>
                    )}
                    {task.due_date && (
                      <span className={`text-xs flex items-center gap-1 ${isOverdue ? 'text-red-500 font-medium' : 'text-slate-400'}`}>
                        {isOverdue ? <AlertTriangle className="w-3 h-3" /> : <Calendar className="w-3 h-3" />}
                        {isOverdue ? 'Overdue · ' : ''}{task.due_date}
                      </span>
                    )}
                  </div>
                </div>

                {/* Update status button — available to members for their tasks and admins for all tasks */}
                {(isAdmin || task.assigned_to === profile?.id) && task.status !== 'done' && (
                  <button
                    onClick={() => setUpdateTask(task)}
                    className="flex-shrink-0 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 text-xs font-medium rounded-lg transition-colors"
                  >
                    Update
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Update status modal */}
      {updateTask && (
        <UpdateStatusModal
          task={updateTask}
          isAdmin={isAdmin}
          onClose={() => setUpdateTask(null)}
          onSaved={() => { setUpdateTask(null); loadTasks(); }}
        />
      )}
    </div>
  );
}

// ─── Update Status Modal ──────────────────────────────────────────────────────
// Members can only update status; Admins can also change priority and due date

function UpdateStatusModal({
  task,
  isAdmin,
  onClose,
  onSaved,
}: {
  task: Task;
  isAdmin: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState(task.status);
  const [priority, setPriority] = useState(task.priority);
  const [dueDate, setDueDate] = useState(task.due_date || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');

    // Members can only change status; admins can change more fields
    const payload = isAdmin
      ? { status, priority, due_date: dueDate || null, updated_at: new Date().toISOString() }
      : { status, updated_at: new Date().toISOString() };

    const { error } = await supabase.from('tasks').update(payload).eq('id', task.id);
    if (error) { setError(error.message); setSaving(false); return; }
    onSaved();
  }

  return (
    <Modal title={`Update: ${task.title}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
        )}

        {/* Everyone can change status */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
          <div className="grid grid-cols-3 gap-2">
            {(['todo', 'in_progress', 'done'] as const).map(s => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`py-2 rounded-lg border-2 text-xs font-medium transition-colors ${
                  status === s
                    ? `border-blue-500 ${statusConfig[s].bg} ${statusConfig[s].color}`
                    : 'border-slate-200 text-slate-500 hover:border-slate-300'
                }`}
              >
                {statusConfig[s].label}
              </button>
            ))}
          </div>
        </div>

        {/* Admins can also change priority and due date */}
        {isAdmin && (
          <>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={e => setPriority(e.target.value as Task['priority'])}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </>
        )}

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg text-sm font-medium transition-colors"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ProjectDetailPage shows all tasks for a single project with full CRUD for admins
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import type { Task, Project, Profile } from '../lib/database.types';
import Modal from '../components/Modal';
import { ArrowLeft, Plus, CreditCard as Edit2, Trash2, User, Calendar, Flag, CheckCircle, Circle, Clock } from 'lucide-react';

interface ProjectDetailPageProps {
  projectId: string;
  onBack: () => void;
}

// Label and styling for each status
const statusConfig: Record<string, { label: string; icon: React.ReactNode; color: string; bg: string }> = {
  todo: { label: 'To Do', icon: <Circle className="w-4 h-4" />, color: 'text-slate-600', bg: 'bg-slate-100' },
  in_progress: { label: 'In Progress', icon: <Clock className="w-4 h-4" />, color: 'text-blue-600', bg: 'bg-blue-50' },
  done: { label: 'Done', icon: <CheckCircle className="w-4 h-4" />, color: 'text-green-600', bg: 'bg-green-50' },
};

// Color for priority badge
const priorityColor: Record<string, string> = {
  low: 'text-green-600 bg-green-50',
  medium: 'text-amber-600 bg-amber-50',
  high: 'text-red-600 bg-red-50',
};

export default function ProjectDetailPage({ projectId, onBack }: ProjectDetailPageProps) {
  const { profile } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  async function loadData() {
    setLoading(true);
    // Load project details
    const { data: proj } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .maybeSingle();
    setProject(proj as Project | null);

    // Load tasks for this project
    const { data: taskData } = await supabase
      .from('tasks')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });
    setTasks((taskData || []) as Task[]);

    // Load project members so we can show their names and allow task assignment
    const { data: pm } = await supabase
      .from('project_members')
      .select('user_id')
      .eq('project_id', projectId);

    if (pm && pm.length > 0) {
      const userIds = pm.map((m: { user_id: string }) => m.user_id);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('*')
        .in('id', userIds);
      setMembers((profiles || []) as Profile[]);
    } else {
      setMembers([]);
    }

    setLoading(false);
  }

  useEffect(() => { loadData(); }, [projectId]);

  // Delete a task after confirmation
  async function handleDeleteTask(task: Task) {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;
    const { error } = await supabase.from('tasks').delete().eq('id', task.id);
    if (!error) setTasks(prev => prev.filter(t => t.id !== task.id));
    else alert('Delete failed: ' + error.message);
  }

  // Filter tasks by status
  const filteredTasks = filterStatus === 'all'
    ? tasks
    : tasks.filter(t => t.status === filterStatus);

  const today = new Date().toISOString().split('T')[0];

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-slate-400 text-sm">Loading project...</div>;
  }

  if (!project) {
    return (
      <div className="text-center py-16">
        <p className="text-slate-400">Project not found.</p>
        <button onClick={onBack} className="mt-3 text-blue-600 text-sm hover:underline">Go back</button>
      </div>
    );
  }

  // Count tasks by status for the summary row
  const countByStatus = (s: string) => tasks.filter(t => t.status === s).length;

  return (
    <div className="max-w-5xl mx-auto">
      {/* Back button and project title */}
      <div className="mb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-slate-500 hover:text-slate-700 text-sm mb-3 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Projects
        </button>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-800">{project.title}</h2>
            {project.description && (
              <p className="text-slate-500 mt-1 text-sm">{project.description}</p>
            )}
          </div>
          {profile?.role === 'admin' && (
            <button
              onClick={() => { setEditTask(null); setShowTaskForm(true); }}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Task
            </button>
          )}
        </div>
      </div>

      {/* Task count summary */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {(['todo', 'in_progress', 'done'] as const).map(s => (
          <button
            key={s}
            onClick={() => setFilterStatus(filterStatus === s ? 'all' : s)}
            className={`p-3 rounded-xl border transition-all text-left ${
              filterStatus === s
                ? 'border-blue-500 bg-blue-50'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className={`flex items-center gap-1.5 ${statusConfig[s].color} mb-1`}>
              {statusConfig[s].icon}
              <span className="text-xs font-medium">{statusConfig[s].label}</span>
            </div>
            <p className="text-xl font-bold text-slate-800">{countByStatus(s)}</p>
          </button>
        ))}
      </div>

      {/* Tasks list */}
      {filteredTasks.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <CheckCircle className="w-10 h-10 mx-auto mb-2 opacity-40" />
          <p className="font-medium">No tasks {filterStatus !== 'all' ? `with status "${filterStatus}"` : 'yet'}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredTasks.map(task => {
            const isOverdue = task.due_date && task.due_date < today && task.status !== 'done';
            const assignee = members.find(m => m.id === task.assigned_to);
            return (
              <div
                key={task.id}
                className={`bg-white border rounded-xl p-4 hover:shadow-sm transition-shadow ${
                  isOverdue ? 'border-red-200' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Status icon */}
                  <div className={`mt-0.5 flex-shrink-0 ${statusConfig[task.status].color}`}>
                    {statusConfig[task.status].icon}
                  </div>

                  {/* Task info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-slate-800">{task.title}</p>
                      {/* Admin actions */}
                      {profile?.role === 'admin' && (
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => { setEditTask(task); setShowTaskForm(true); }}
                            className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteTask(task)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {task.description && (
                      <p className="text-sm text-slate-500 mt-0.5 line-clamp-2">{task.description}</p>
                    )}

                    {/* Meta row: assignee, due date, priority */}
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusConfig[task.status].bg} ${statusConfig[task.status].color}`}>
                        {statusConfig[task.status].label}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1 ${priorityColor[task.priority]}`}>
                        <Flag className="w-3 h-3" />
                        {task.priority}
                      </span>
                      {assignee && (
                        <span className="text-xs flex items-center gap-1 text-slate-500">
                          <User className="w-3 h-3" />
                          {assignee.full_name}
                        </span>
                      )}
                      {task.due_date && (
                        <span className={`text-xs flex items-center gap-1 ${isOverdue ? 'text-red-500 font-medium' : 'text-slate-400'}`}>
                          <Calendar className="w-3 h-3" />
                          {isOverdue ? 'Overdue · ' : ''}{task.due_date}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Task form modal */}
      {showTaskForm && (
        <TaskFormModal
          projectId={projectId}
          task={editTask}
          members={members}
          onClose={() => setShowTaskForm(false)}
          onSaved={() => { setShowTaskForm(false); loadData(); }}
        />
      )}
    </div>
  );
}

// ─── Task Create/Edit Form Modal ──────────────────────────────────────────────

function TaskFormModal({
  projectId,
  task,
  members,
  onClose,
  onSaved,
}: {
  projectId: string;
  task: Task | null;
  members: Profile[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [status, setStatus] = useState(task?.status || 'todo');
  const [priority, setPriority] = useState(task?.priority || 'medium');
  const [assignedTo, setAssignedTo] = useState(task?.assigned_to || '');
  const [dueDate, setDueDate] = useState(task?.due_date || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) { setError('Title is required'); return; }
    setSaving(true);
    setError('');

    const payload = {
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      assigned_to: assignedTo || null,
      due_date: dueDate || null,
      updated_at: new Date().toISOString(),
    };

    if (task) {
      // Update existing task
      const { error } = await supabase.from('tasks').update(payload).eq('id', task.id);
      if (error) { setError(error.message); setSaving(false); return; }
    } else {
      // Create new task
      const { error } = await supabase.from('tasks').insert({
        ...payload,
        project_id: projectId,
        created_by: user!.id,
      });
      if (error) { setError(error.message); setSaving(false); return; }
    }

    onSaved();
  }

  return (
    <Modal title={task ? 'Edit Task' : 'New Task'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Title *</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. Set up database"
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={2}
            placeholder="Details about this task..."
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
        </div>

        {/* Status and Priority in one row */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
            <select
              value={status}
              onChange={e => setStatus(e.target.value as Task['status'])}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
            </select>
          </div>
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
        </div>

        {/* Assign to and due date in one row */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Assign To</label>
            <select
              value={assignedTo}
              onChange={e => setAssignedTo(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Unassigned</option>
              {members.map(m => (
                <option key={m.id} value={m.id}>{m.full_name}</option>
              ))}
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
        </div>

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
            {saving ? 'Saving...' : task ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

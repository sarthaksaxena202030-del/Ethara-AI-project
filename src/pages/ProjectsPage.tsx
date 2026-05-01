// ProjectsPage — Admins can view, create, edit, delete projects and manage members
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import type { Project, Profile } from '../lib/database.types';
import Modal from '../components/Modal';
import { Plus, CreditCard as Edit2, Trash2, Users, FolderOpen, FolderKanban, Calendar, ChevronRight } from 'lucide-react';

interface ProjectsPageProps {
  onOpenProject: (projectId: string) => void;
}

// Colors for project status badges
const statusColors: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  completed: 'bg-blue-100 text-blue-700',
  archived: 'bg-slate-100 text-slate-500',
};

export default function ProjectsPage({ onOpenProject }: ProjectsPageProps) {
  const { profile } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editProject, setEditProject] = useState<Project | null>(null);
  const [showMembers, setShowMembers] = useState<Project | null>(null);

  // Load all projects the user can see
  async function loadProjects() {
    setLoading(true);
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error) setProjects((data || []) as Project[]);
    setLoading(false);
  }

  useEffect(() => { loadProjects(); }, []);

  // Delete a project after confirmation
  async function handleDelete(project: Project) {
    if (!window.confirm(`Delete project "${project.title}"? This will also delete all tasks.`)) return;
    const { error } = await supabase.from('projects').delete().eq('id', project.id);
    if (!error) setProjects(prev => prev.filter(p => p.id !== project.id));
    else alert('Failed to delete: ' + error.message);
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-slate-400 text-sm">Loading projects...</div>;
  }

  return (
    <div className="max-w-6xl mx-auto">
      {/* Page header with create button (admin only) */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Projects</h2>
          <p className="text-slate-500 text-sm mt-0.5">{projects.length} project{projects.length !== 1 ? 's' : ''}</p>
        </div>
        {profile?.role === 'admin' && (
          <button
            onClick={() => { setEditProject(null); setShowForm(true); }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Project
          </button>
        )}
      </div>

      {/* Empty state */}
      {projects.length === 0 && (
        <div className="text-center py-16 text-slate-400">
          <FolderKanban className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p className="font-medium">No projects yet</p>
          {profile?.role === 'admin' && (
            <p className="text-sm mt-1">Create your first project above.</p>
          )}
        </div>
      )}

      {/* Project cards grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map(project => (
          <div
            key={project.id}
            className="bg-white border border-slate-200 rounded-xl p-5 hover:shadow-md transition-shadow"
          >
            {/* Status badge */}
            <div className="flex items-start justify-between gap-2 mb-3">
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusColors[project.status]}`}>
                {project.status}
              </span>
              {/* Admin action buttons */}
              {profile?.role === 'admin' && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setShowMembers(project)}
                    className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Manage members"
                  >
                    <Users className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => { setEditProject(project); setShowForm(true); }}
                    className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                    title="Edit project"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(project)}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Delete project"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Title and description */}
            <h3 className="font-semibold text-slate-800 mb-1">{project.title}</h3>
            {project.description && (
              <p className="text-sm text-slate-500 line-clamp-2 mb-3">{project.description}</p>
            )}

            {/* Created date */}
            <div className="flex items-center gap-1 text-xs text-slate-400 mb-4">
              <Calendar className="w-3 h-3" />
              {new Date(project.created_at).toLocaleDateString()}
            </div>

            {/* Open project button */}
            <button
              onClick={() => onOpenProject(project.id)}
              className="w-full flex items-center justify-center gap-2 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-sm text-slate-600 font-medium transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Open Project
              <ChevronRight className="w-3.5 h-3.5 ml-auto" />
            </button>
          </div>
        ))}
      </div>

      {/* Create / Edit project modal */}
      {showForm && (
        <ProjectFormModal
          project={editProject}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); loadProjects(); }}
        />
      )}

      {/* Manage members modal */}
      {showMembers && (
        <MembersModal
          project={showMembers}
          onClose={() => setShowMembers(null)}
        />
      )}
    </div>
  );
}

// ─── Project Create/Edit Form Modal ──────────────────────────────────────────

function ProjectFormModal({
  project,
  onClose,
  onSaved,
}: {
  project: Project | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [title, setTitle] = useState(project?.title || '');
  const [description, setDescription] = useState(project?.description || '');
  const [status, setStatus] = useState<'active' | 'completed' | 'archived'>(
    project?.status || 'active'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) { setError('Title is required'); return; }
    setSaving(true);
    setError('');

    if (project) {
      // Update existing project
      const { error } = await supabase
        .from('projects')
        .update({ title: title.trim(), description: description.trim(), status, updated_at: new Date().toISOString() })
        .eq('id', project.id);
      if (error) { setError(error.message); setSaving(false); return; }
    } else {
      // Create new project
      const { error } = await supabase
        .from('projects')
        .insert({ title: title.trim(), description: description.trim(), status, created_by: user!.id });
      if (error) { setError(error.message); setSaving(false); return; }
    }

    onSaved();
  }

  return (
    <Modal title={project ? 'Edit Project' : 'New Project'} onClose={onClose}>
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
            placeholder="e.g. Website Redesign"
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="What is this project about?"
            rows={3}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
          <select
            value={status}
            onChange={e => setStatus(e.target.value as typeof status)}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>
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
            {saving ? 'Saving...' : project ? 'Save Changes' : 'Create Project'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ─── Manage Members Modal ─────────────────────────────────────────────────────

function MembersModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const [allUsers, setAllUsers] = useState<Profile[]>([]);
  const [memberIds, setMemberIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      // Load all profiles
      const { data: users } = await supabase.from('profiles').select('*').order('full_name');
      // Load current project members
      const { data: members } = await supabase
        .from('project_members')
        .select('user_id')
        .eq('project_id', project.id);

      setAllUsers((users || []) as Profile[]);
      setMemberIds(new Set((members || []).map((m: { user_id: string }) => m.user_id)));
      setLoading(false);
    }
    load();
  }, [project.id]);

  // Toggle membership — add or remove a user from the project
  async function toggleMember(userId: string, currentlyMember: boolean) {
    setSaving(userId);
    if (currentlyMember) {
      await supabase
        .from('project_members')
        .delete()
        .eq('project_id', project.id)
        .eq('user_id', userId);
      setMemberIds(prev => { const s = new Set(prev); s.delete(userId); return s; });
    } else {
      await supabase
        .from('project_members')
        .insert({ project_id: project.id, user_id: userId });
      setMemberIds(prev => new Set(prev).add(userId));
    }
    setSaving(null);
  }

  return (
    <Modal title={`Members — ${project.title}`} onClose={onClose}>
      {loading ? (
        <p className="text-sm text-slate-400 text-center py-6">Loading...</p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-slate-500 mb-3">Toggle users to add or remove them from this project.</p>
          {allUsers.map(user => {
            const isMember = memberIds.has(user.id);
            return (
              <div key={user.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50">
                {/* User avatar */}
                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 text-sm font-semibold flex-shrink-0">
                  {user.full_name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-700 truncate">{user.full_name}</p>
                  <p className="text-xs text-slate-400 capitalize">{user.role}</p>
                </div>
                {/* Toggle button */}
                <button
                  onClick={() => toggleMember(user.id, isMember)}
                  disabled={saving === user.id}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    isMember
                      ? 'bg-red-50 text-red-600 hover:bg-red-100'
                      : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                  }`}
                >
                  {saving === user.id ? '...' : isMember ? 'Remove' : 'Add'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

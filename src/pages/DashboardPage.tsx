// DashboardPage shows summary stats and overdue tasks for the current user
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import type { Task, Project } from '../lib/database.types';
import {
  FolderKanban, CheckSquare, Clock, AlertTriangle,
  TrendingUp, Circle
} from 'lucide-react';

interface Stats {
  totalProjects: number;
  totalTasks: number;
  doneTasks: number;
  overdueTasks: Task[];
  inProgressTasks: Task[];
  recentProjects: Project[];
}

// Map task priority to a color class
const priorityColor: Record<string, string> = {
  low: 'text-green-600 bg-green-50',
  medium: 'text-amber-600 bg-amber-50',
  high: 'text-red-600 bg-red-50',
};

// Map task status to a label and color
const statusLabel: Record<string, { label: string; color: string }> = {
  todo: { label: 'To Do', color: 'text-slate-600 bg-slate-100' },
  in_progress: { label: 'In Progress', color: 'text-blue-600 bg-blue-50' },
  done: { label: 'Done', color: 'text-green-600 bg-green-50' },
};

export default function DashboardPage() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<Stats>({
    totalProjects: 0,
    totalTasks: 0,
    doneTasks: 0,
    overdueTasks: [],
    inProgressTasks: [],
    recentProjects: [],
  });
  const [loading, setLoading] = useState(true);

  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format

  useEffect(() => {
    async function loadStats() {
      setLoading(true);

      // Load projects visible to this user (RLS handles filtering)
      const { data: projects } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);

      // Load tasks visible to this user
      const { data: tasks } = await supabase
        .from('tasks')
        .select('*');

      const allTasks = (tasks || []) as Task[];
      const allProjects = (projects || []) as Project[];

      // Find overdue tasks — past due date and not done
      const overdueTasks = allTasks.filter(
        t => t.due_date && t.due_date < today && t.status !== 'done'
      );

      // Tasks currently in progress
      const inProgressTasks = allTasks.filter(t => t.status === 'in_progress');

      setStats({
        totalProjects: allProjects.length,
        totalTasks: allTasks.length,
        doneTasks: allTasks.filter(t => t.status === 'done').length,
        overdueTasks,
        inProgressTasks,
        recentProjects: allProjects,
      });
      setLoading(false);
    }

    loadStats();
  }, [profile]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-slate-400 text-sm">Loading dashboard...</div>
      </div>
    );
  }

  // Calculate task completion percentage
  const completionPct = stats.totalTasks > 0
    ? Math.round((stats.doneTasks / stats.totalTasks) * 100)
    : 0;

  return (
    <div className="max-w-6xl mx-auto">
      {/* Welcome header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-slate-800">
          Good day, {profile?.full_name?.split(' ')[0]}!
        </h2>
        <p className="text-slate-500 mt-1 text-sm">
          Here's what's happening across your projects.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          icon={<FolderKanban className="w-5 h-5 text-blue-600" />}
          label="Total Projects"
          value={stats.totalProjects}
          bg="bg-blue-50"
        />
        <StatCard
          icon={<CheckSquare className="w-5 h-5 text-green-600" />}
          label="Total Tasks"
          value={stats.totalTasks}
          bg="bg-green-50"
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5 text-amber-600" />}
          label="Completed"
          value={`${stats.doneTasks} (${completionPct}%)`}
          bg="bg-amber-50"
        />
        <StatCard
          icon={<AlertTriangle className="w-5 h-5 text-red-600" />}
          label="Overdue"
          value={stats.overdueTasks.length}
          bg="bg-red-50"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Overdue tasks list */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <h3 className="font-semibold text-slate-800">Overdue Tasks</h3>
            {stats.overdueTasks.length > 0 && (
              <span className="ml-auto text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium">
                {stats.overdueTasks.length}
              </span>
            )}
          </div>
          {stats.overdueTasks.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">No overdue tasks!</p>
          ) : (
            <div className="space-y-2">
              {stats.overdueTasks.map(task => (
                <TaskRow key={task.id} task={task} showDue />
              ))}
            </div>
          )}
        </div>

        {/* In-progress tasks list */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-blue-500" />
            <h3 className="font-semibold text-slate-800">In Progress</h3>
            {stats.inProgressTasks.length > 0 && (
              <span className="ml-auto text-xs bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full font-medium">
                {stats.inProgressTasks.length}
              </span>
            )}
          </div>
          {stats.inProgressTasks.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">No tasks in progress.</p>
          ) : (
            <div className="space-y-2">
              {stats.inProgressTasks.map(task => (
                <TaskRow key={task.id} task={task} />
              ))}
            </div>
          )}
        </div>

        {/* Recent projects */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <FolderKanban className="w-4 h-4 text-slate-500" />
            <h3 className="font-semibold text-slate-800">Recent Projects</h3>
          </div>
          {stats.recentProjects.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">No projects yet.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {stats.recentProjects.map(project => (
                <div key={project.id} className="p-3 border border-slate-100 rounded-lg hover:border-slate-200 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-slate-700 text-sm truncate">{project.title}</p>
                    <StatusBadge status={project.status} />
                  </div>
                  {project.description && (
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">{project.description}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Small stat summary card
function StatCard({ icon, label, value, bg }: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  bg: string;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className={`w-9 h-9 ${bg} rounded-lg flex items-center justify-center mb-3`}>
        {icon}
      </div>
      <p className="text-2xl font-bold text-slate-800">{value}</p>
      <p className="text-xs text-slate-500 mt-0.5">{label}</p>
    </div>
  );
}

// Single task row for the lists
function TaskRow({ task, showDue }: { task: Task; showDue?: boolean }) {
  return (
    <div className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50 transition-colors">
      <Circle className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-slate-700 truncate font-medium">{task.title}</p>
        {showDue && task.due_date && (
          <p className="text-xs text-red-500">Due {task.due_date}</p>
        )}
      </div>
      <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize flex-shrink-0 ${priorityColor[task.priority]}`}>
        {task.priority}
      </span>
      <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${statusLabel[task.status].color}`}>
        {statusLabel[task.status].label}
      </span>
    </div>
  );
}

// Small colored badge for project status
function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    active: 'bg-green-100 text-green-700',
    completed: 'bg-blue-100 text-blue-700',
    archived: 'bg-slate-100 text-slate-500',
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize flex-shrink-0 ${colors[status] || colors.archived}`}>
      {status}
    </span>
  );
}

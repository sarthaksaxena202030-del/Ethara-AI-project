// App.tsx — root component; handles which page is shown based on auth state
import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import ProjectsPage from './pages/ProjectsPage';
import ProjectDetailPage from './pages/ProjectDetailPage';
import TasksPage from './pages/TasksPage';

// Inner component that has access to the auth context
function AppInner() {
  const { user, profile, loading } = useAuth();

  // Track which page/section is active (simple client-side routing with state)
  const [currentPage, setCurrentPage] = useState('dashboard');
  // Store the currently opened project ID when drilling into a project
  const [openProjectId, setOpenProjectId] = useState<string | null>(null);

  // Show a loading screen while we check if the user is logged in
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <div className="text-slate-500 text-sm">Loading...</div>
      </div>
    );
  }

  // Not logged in — show the auth page
  if (!user || !profile) {
    return <AuthPage />;
  }

  // Navigate to a page and clear any project drill-down
  function navigateTo(page: string) {
    setCurrentPage(page);
    setOpenProjectId(null);
  }

  // Open a specific project detail view
  function openProject(projectId: string) {
    setOpenProjectId(projectId);
    setCurrentPage('projects'); // keep projects tab active
  }

  // Render the correct page based on current navigation state
  function renderPage() {
    // If a project is open, show its detail page
    if (currentPage === 'projects' && openProjectId) {
      return (
        <ProjectDetailPage
          projectId={openProjectId}
          onBack={() => setOpenProjectId(null)}
        />
      );
    }

    switch (currentPage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'projects':
        // Members don't have access to the projects page — redirect to dashboard
        if (profile.role !== 'admin') return <DashboardPage />;
        return <ProjectsPage onOpenProject={openProject} />;
      case 'tasks':
        return <TasksPage />;
      default:
        return <DashboardPage />;
    }
  }

  return (
    <Layout currentPage={currentPage} onNavigate={navigateTo}>
      {renderPage()}
    </Layout>
  );
}

// Wrap everything in the AuthProvider so all children can access auth state
export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}

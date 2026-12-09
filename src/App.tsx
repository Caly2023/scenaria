import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ToastProvider, useToast } from "./contexts/ToastContext";
import { ProjectProvider } from "./contexts/ProjectContext";
import { AppContent } from "./AppContent";

function AppWithProviders() {
  const { user } = useAuth();
  const { addToast } = useToast();
  // Keyed by account: signing in as someone else never sees the previous account's state (data.md D-09).
  return (
    <ProjectProvider key={user?.uid ?? "anon"} user={user} addToast={addToast}>
      <AppContent />
    </ProjectProvider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppWithProviders />
      </AuthProvider>
    </ToastProvider>
  );
}

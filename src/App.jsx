

import { useAuth } from "./context/AuthContext";
import AuthScreen from "./pages/AuthScreen";
import AppShell from "./components/layout/AppShell";

function App() {
    const { user, loading, isGuest } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-(--bg) text-(--text)">
                <div className="text-center">
                    <div className="w-9 h-9 border-4 border-(--border) border-t-(--accent) rounded-full animate-spin mx-auto" />
                    <p className="mt-4 text-sm text-(--text-muted)">
                        Preparing your productivity space...
                    </p>
                </div>
            </div>
        );
    }

    if (!user && !isGuest) {
        return <AuthScreen />;
    }

    return <AppShell />;
}

export default App;

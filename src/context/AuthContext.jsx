
import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

import { supabase } from "../lib/supabase";
import { verifyGuestWorkspace } from "../lib/guestWorkspace";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isGuest, setIsGuest] = useState(false);

    useEffect(() => {
        let mounted = true;

        // Restore an existing session
        const initializeAuth = async () => {
            try {
                const { data, error } = await supabase.auth.getSession();

                if (error) throw error;

                if (!mounted) return;

                const currentUser = data?.session?.user ?? null;

                if (currentUser) {
                    // Restore registered user
                    setUser(currentUser);
                    setIsGuest(false);
                } else {
                    // Restore guest session from this device
                    const guestId = localStorage.getItem(
                        "taskforge-guest-id"
                    );

                    const accessToken = localStorage.getItem(
                        "taskforge-guest-token"
                    );

                    if (guestId && accessToken) {
                        setUser(null);
                        setIsGuest(true);
                    } else {
                        setUser(null);
                        setIsGuest(false);
                    }
                }
            } catch (error) {
                console.error("TaskForge session error:", error);
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        };

        initializeAuth();

        // Listen for authentication changes
        const {
            data: { subscription }
        } = supabase.auth.onAuthStateChange((event, session) => {
            if (!mounted) return;

            if (session?.user) {
                setUser(session.user);
                setIsGuest(false);

                localStorage.removeItem("taskforge-guest-id");
                localStorage.removeItem("taskforge-guest-token");
            }

        if (event === "SIGNED_OUT") {
    setUser(null);
    setIsGuest(false);
}

        });

        return () => {
            mounted = false;
            subscription.unsubscribe();
        };
    }, []);

    // Register a new account
    const signUp = async (fullName, email, password) => {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: fullName
                }
            }
        });

        if (error) throw error;

        return data;
    };

    // Sign in
    const signIn = async (email, password) => {
        const { data, error } =
            await supabase.auth.signInWithPassword({
                email,
                password
            });

        if (error) throw error;

        setUser(data.user);
        setIsGuest(false);

        localStorage.removeItem("taskforge-guest-id");
        localStorage.removeItem("taskforge-guest-token");

        return data;
    };

    
 // Continue as guest
const continueAsGuest = async (turnstileToken) => {
    const savedGuestId = localStorage.getItem("taskforge-guest-id");
    const savedGuestToken = localStorage.getItem("taskforge-guest-token");

    // Restore an existing guest workspace if credentials are valid
    if (savedGuestId && savedGuestToken) {
        const isValid = await verifyGuestWorkspace();

        if (isValid) {
            setUser(null);
            setIsGuest(true);
            return;
        }

        // Credentials are invalid, so remove them before creating a new workspace
        localStorage.removeItem("taskforge-guest-id");
        localStorage.removeItem("taskforge-guest-token");
    }

    if (!turnstileToken) {
        throw new Error("Please complete the security verification.");
    }

    // Create a new guest workspace
    const { data, error: workspaceError } =
        await supabase.functions.invoke("guest-workspace", {
            body: {
                action: "create",
                turnstileToken,
                timezone:
                    Intl.DateTimeFormat().resolvedOptions().timeZone ||
                    "Africa/Nairobi",
            },
        });

    if (workspaceError) throw workspaceError;

    if (!data?.guestId || !data?.accessToken) {
        throw new Error("Could not create your guest workspace.");
    }

    const { error: signOutError } =
        await supabase.auth.signOut();

    if (signOutError) throw signOutError;

    localStorage.setItem("taskforge-guest-id", data.guestId);
    localStorage.setItem("taskforge-guest-token", data.accessToken);

    setUser(null);
    setIsGuest(true);
};

  // Sign out
const signOut = async () => {
    // Guest sign-out: preserve workspace credentials for later restoration
    if (isGuest) {
        setUser(null);
        setIsGuest(false);
        return;
    }

    // Registered-user sign-out
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    setUser(null);
    setIsGuest(false);

    localStorage.removeItem("taskforge-guest-id");
    localStorage.removeItem("taskforge-guest-token");
    localStorage.removeItem("taskforge-guest-tasks");
};

    // Request password reset
    const resetPassword = async (email) => {
        const { error } = await supabase.auth.resetPasswordForEmail(
            email,
            {
                redirectTo: window.location.origin + "/?reset-password=true"
            }
        );

        if (error) throw error;
    };

    // Update password
    const updatePassword = async (password) => {
        const { error } = await supabase.auth.updateUser({
            password
        });

        if (error) throw error;
    };

    const value = {
        user,
        loading,
        isGuest,
        signUp,
        signIn,
        signOut,
        continueAsGuest,
        resetPassword,
        updatePassword
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}


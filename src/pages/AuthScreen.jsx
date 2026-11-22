import "./AuthScreen.css";
import { useState } from "react";
import {
    Eye,
    EyeOff,
    ShieldCheck,
    CheckCircle2,
    AlertCircle,
    Zap
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { Turnstile } from "@marsidev/react-turnstile";

function AuthScreen() {
    const {
        signUp,
        signIn,
        continueAsGuest,
        resetPassword
    } = useAuth();

    const [mode, setMode] = useState("signin");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("");
    const [turnstileToken, setTurnstileToken] = useState("");

    const passwordStrength = () => {
        let score = 0;

        if (password.length >= 8) score++;
        if (/[A-Z]/.test(password)) score++;
        if (/[a-z]/.test(password)) score++;
        if (/[0-9]/.test(password)) score++;
        if (/[^A-Za-z0-9]/.test(password)) score++;

        return score;
    };

    const strength = passwordStrength();

    const showMessage = (text, type = "error") => {
        setMessage(text);
        setMessageType(type);
    };

    const changeMode = (newMode) => {
        setMode(newMode);
        setMessage("");
        setPassword("");
        setConfirmPassword("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");

        if (!email.trim()) {
            return showMessage("Please enter your email address.");
        }

        if (mode === "signup") {
            if (!fullName.trim()) {
                return showMessage("Please enter your full name.");
            }

            if (password.length < 8) {
                return showMessage("Your password must contain at least 8 characters.");
            }

            if (password !== confirmPassword) {
                return showMessage("Your passwords do not match.");
            }
        }

        if (!password && mode !== "forgot") {
            return showMessage("Please enter your password.");
        }

        setLoading(true);

        try {
            if (mode === "signup") {
                const data = await signUp(fullName.trim(), email.trim(), password);

                if (!data.session) {
                    showMessage(
                        "Account created! Check your email to confirm your account.",
                        "success"
                    );
                }
            }

            if (mode === "signin") {
                await signIn(email.trim(), password);
            }

            if (mode === "forgot") {
                await resetPassword(email.trim());

                showMessage(
                    "Password reset instructions have been sent to your email.",
                    "success"
                );
            }
        } catch (error) {
            showMessage(error.message || "Something went wrong. Please try again.");
        } finally {
            setLoading(false);
        }
    };

const handleGuest = async () => {
    setMessage("");

    if (!turnstileToken) {
        showMessage("Please complete the security verification.");
        return;
    }

    setLoading(true);

    try {
        await continueAsGuest(turnstileToken);
        setTurnstileToken("");
    } catch (error) {
        setTurnstileToken("");
        showMessage(error.message || "Unable to continue as guest.");
    } finally {
        setLoading(false);
    }
};

    const strengthLabel = [
        "Very weak",
        "Weak",
        "Fair",
        "Good",
        "Strong",
        "Excellent"
    ][strength];

    return (
        <main className="auth-screen">
            <div className="auth-wrapper">

                {/* BRAND */}
                <header className="auth-brand">
                    <div className="auth-brand-icon">
                        <Zap size={25} strokeWidth={2.5} />
                    </div>

                    <div>
                        <h1>TASKFORGE</h1>
                        <p>FORGED FOR PROGRESS</p>
                    </div>
                </header>

                {/* INTRODUCTION */}
                <section className="auth-heading">
                    <span className="auth-eyebrow">
                        YOUR NEXT CHAPTER STARTS HERE
                    </span>

                    <h2>
                        Make room for
                        <br />
                        <span>great things.</span>
                    </h2>

                    <p>
                        Organize your goals, manage your responsibilities,
                        and make every day count.
                    </p>
                </section>

                {/* AUTH CARD */}
                <section className="auth-card">

                    {mode !== "forgot" && (
                        <div className="auth-tabs">
                            <button
                                type="button"
                                className={mode === "signin" ? "active" : ""}
                                onClick={() => changeMode("signin")}
                            >
                                Sign In
                            </button>

                            <button
                                type="button"
                                className={mode === "signup" ? "active" : ""}
                                onClick={() => changeMode("signup")}
                            >
                                Create Account
                            </button>
                        </div>
                    )}

                    <div className="auth-form-heading">
                        <h3>
                            {mode === "signin" && "Welcome back"}
                            {mode === "signup" && "Create your account"}
                            {mode === "forgot" && "Reset your password"}
                        </h3>

                        <p>
                            {mode === "signin" && "Pick up where you left off."}
                            {mode === "signup" && "Start building a more productive life."}
                            {mode === "forgot" && "We'll send you instructions to reset your password."}
                        </p>
                    </div>

                    {message && (
                        <div className={`auth-message ${messageType}`}>
                            {messageType === "success"
                                ? <CheckCircle2 size={18} />
                                : <AlertCircle size={18} />
                            }
                            <span>{message}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>

                        {mode === "signup" && (
                            <div className="auth-field">
                                <label>Full name</label>
                                <input
                                    type="text"
                                    placeholder="Enter your full name"
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    autoComplete="name"
                                />
                            </div>
                        )}

                        <div className="auth-field">
                            <label>Email address</label>
                            <input
                                type="email"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="email"
                            />
                        </div>

                        {mode !== "forgot" && (
                            <div className="auth-field">
                                <label>Password</label>

                                <div className="auth-password-wrapper">
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Enter your password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        autoComplete={
                                            mode === "signup"
                                                ? "new-password"
                                                : "current-password"
                                        }
                                    />

                                    <button
                                        type="button"
                                        className="password-toggle"
                                        onClick={() => setShowPassword(!showPassword)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                    >
                                        {showPassword
                                            ? <EyeOff size={18} />
                                            : <Eye size={18} />
                                        }
                                    </button>
                                </div>

                                {mode === "signup" && password.length > 0 && (
                                    <div className="password-strength">
                                        <div className="strength-bars">
                                            {[1, 2, 3, 4, 5].map((bar) => (
                                                <span
                                                    key={bar}
                                                    className={bar <= strength ? "filled" : ""}
                                                />
                                            ))}
                                        </div>

                                        <small>
                                            Password strength: {strengthLabel}
                                        </small>
                                    </div>
                                )}
                            </div>
                        )}

                        {mode === "signup" && (
                            <div className="auth-field">
                                <label>Confirm password</label>

                                <div className="auth-password-wrapper">
                                    <input
                                        type={showConfirmPassword ? "text" : "password"}
                                        placeholder="Confirm your password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        autoComplete="new-password"
                                    />

                                    <button
                                        type="button"
                                        className="password-toggle"
                                        onClick={() =>
                                            setShowConfirmPassword(!showConfirmPassword)
                                        }
                                        aria-label={
                                            showConfirmPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                    >
                                        {showConfirmPassword
                                            ? <EyeOff size={18} />
                                            : <Eye size={18} />
                                        }
                                    </button>
                                </div>
                            </div>
                        )}

                        {mode === "signin" && (
                            <div className="auth-forgot">
                                <button
                                    type="button"
                                    onClick={() => changeMode("forgot")}
                                >
                                    Forgot password?
                                </button>
                            </div>
                        )}

                        <button
                            type="submit"
                            className="auth-submit"
                            disabled={loading}
                        >
                            {loading
                                ? "Please wait..."
                                : mode === "signin"
                                    ? "Sign In"
                                    : mode === "signup"
                                        ? "Create Account"
                                        : "Send Reset Instructions"
                            }
                        </button>
                    </form>

                    {mode !== "forgot" && (
                        <>
                            <div className="auth-divider">
                                <span>OR</span>
                            </div>

                            <div className="auth-turnstile">
  <Turnstile
    siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY}
    onSuccess={(token) => {
        console.log("Turnstile success");
        setTurnstileToken(token);
    }}
    onExpire={() => {
        console.log("Turnstile expired");
        setTurnstileToken("");
    }}
    onError={(error) => {
        console.error("Turnstile error:", error);
        setTurnstileToken("");
    }}
    onWidgetLoad={() => {
        console.log("Turnstile widget loaded");
    }}
/>
</div>

                            <button
                                type="button"
                                className="auth-guest"
                                onClick={handleGuest}
                                disabled={loading}
                            >
                                Continue as Guest
                            </button>
                        </>
                    )}

                    {mode === "forgot" && (
                        <button
                            type="button"
                            className="auth-back"
                            onClick={() => changeMode("signin")}
                        >
                            Back to Sign In
                        </button>
                    )}

                    <div className="auth-security">
                        <ShieldCheck size={16} />
                        <span>Your account and data are protected.</span>
                    </div>
                </section>

                <footer className="auth-footer">
                    TASKFORGE 2.1 <span>•</span> YOUR PRODUCTIVITY SPACE
                </footer>
            </div>
        </main>
    );
}

export default AuthScreen;

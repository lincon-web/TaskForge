
import { useEffect, useState } from "react";
import {
    CheckCircle2,
    Circle,
    Clock3,
    ListTodo,
    TrendingUp,
    AlertCircle,
    CalendarDays,
    RefreshCw
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import "./Dashboard.css";

function getToday() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function Dashboard() {
    const { user, isGuest } = useAuth();

    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadTasks = async () => {
        setLoading(true);
        setError("");

        try {
            if (user) {
                const { data, error } = await supabase
                    .from("tasks")
                    .select("*")
                    .eq("user_id", user.id)
                    .order("created_at", { ascending: false });

                if (error) throw error;

                setTasks(
                    (data || []).map((task) => ({
                        id: String(task.id),
                        text: task.title,
                        category: task.category,
                        priority: task.priority,
                        dueDate: task.due_date || "",
                        completed: task.completed
                    }))
                );
            } else if (isGuest) {
                const savedTasks = localStorage.getItem(
                    "taskforge-guest-tasks"
                );

                const parsedTasks = savedTasks
                    ? JSON.parse(savedTasks)
                    : [];

                setTasks(Array.isArray(parsedTasks) ? parsedTasks : []);
            }
        } catch (err) {
            console.error("Dashboard task loading error:", err);
            setError("We couldn't load your tasks. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadTasks();
    }, [user?.id, isGuest]);

    const today = getToday();

    const total = tasks.length;
    const completed = tasks.filter(task => task.completed).length;
    const pending = total - completed;

    const completionRate = total > 0
        ? Math.round((completed / total) * 100)
        : 0;

    const overdue = tasks.filter(task =>
        !task.completed && task.dueDate && task.dueDate < today
    ).length;

    const dueToday = tasks.filter(task =>
        !task.completed && task.dueDate === today
    ).length;

    const upcoming = tasks.filter(task =>
        !task.completed && task.dueDate && task.dueDate > today
    ).length;

    const recentTasks = tasks.slice(0, 5);

    const displayName =
        user?.user_metadata?.full_name ||
        user?.email?.split("@")[0] ||
        "there";

    const firstName = displayName.split(" ")[0];

    const dateLabel = new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric"
    });

    return (
        <div className="dashboard">

            {/* WELCOME */}
            <section className="dashboard-welcome">
                <div>
                    <span className="dashboard-eyebrow">
                        {dateLabel.toUpperCase()}
                    </span>

                    <h2>
                        Good to see you, {firstName}.
                    </h2>

                    <p>
                        Every small step counts. Let's make today productive.
                    </p>
                </div>

                <button
                    className="dashboard-refresh"
                    onClick={loadTasks}
                    disabled={loading}
                    title="Refresh dashboard"
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </section>

            {error && (
                <div className="dashboard-error">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                </div>
            )}

            {/* STATISTICS */}
            <section className="dashboard-stats">

                <div className="dashboard-stat-card">
                    <div className="stat-icon blue">
                        <ListTodo size={20} />
                    </div>

                    <span>Total tasks</span>

                    <strong>
                        {loading ? "—" : total}
                    </strong>

                    <small>All your tasks</small>
                </div>

                <div className="dashboard-stat-card">
                    <div className="stat-icon green">
                        <CheckCircle2 size={20} />
                    </div>

                    <span>Completed</span>

                    <strong>
                        {loading ? "—" : completed}
                    </strong>

                    <small>Tasks finished</small>
                </div>

                <div className="dashboard-stat-card">
                    <div className="stat-icon orange">
                        <Clock3 size={20} />
                    </div>

                    <span>Remaining</span>

                    <strong>
                        {loading ? "—" : pending}
                    </strong>

                    <small>Still to be done</small>
                </div>

                <div className="dashboard-stat-card">
                    <div className="stat-icon purple">
                        <TrendingUp size={20} />
                    </div>

                    <span>Completion rate</span>

                    <strong>
                        {loading ? "—" : `${completionRate}%`}
                    </strong>

                    <small>Overall progress</small>
                </div>

            </section>

            {/* LOWER DASHBOARD */}
            <section className="dashboard-grid">

                {/* PROGRESS */}
                <div className="dashboard-panel progress-panel">
                    <div className="panel-heading">
                        <div>
                            <h3>Productivity overview</h3>
                            <p>Your overall task progress</p>
                        </div>

                        <TrendingUp size={19} />
                    </div>

                    <div className="progress-content">
                        <div
                            className="progress-ring"
                            style={{
                                "--progress": `${loading ? 0 : completionRate}%`
                            }}
                        >
                            <div className="progress-ring-inner">
                                <strong>
                                    {loading ? "—" : `${completionRate}%`}
                                </strong>
                                <span>Completed</span>
                            </div>
                        </div>

                        <div className="progress-details">
                            <div>
                                <span className="progress-dot completed-dot" />
                                <span>Completed</span>
                                <strong>{loading ? "—" : completed}</strong>
                            </div>

                            <div>
                                <span className="progress-dot pending-dot" />
                                <span>Remaining</span>
                                <strong>{loading ? "—" : pending}</strong>
                            </div>

                            <div className="progress-total">
                                <span>Total tasks</span>
                                <strong>{loading ? "—" : total}</strong>
                            </div>
                        </div>
                    </div>
                </div>

                {/* REMINDERS */}
                <div className="dashboard-panel reminders-panel">
                    <div className="panel-heading">
                        <div>
                            <h3>Task reminders</h3>
                            <p>Keep an eye on your deadlines</p>
                        </div>

                        <CalendarDays size={19} />
                    </div>

                    <div className="reminder-list">
                        <div className="reminder-item">
                            <div className="reminder-icon overdue-icon">
                                <AlertCircle size={18} />
                            </div>

                            <div>
                                <strong>Overdue</strong>
                                <span>Past their deadlines</span>
                            </div>

                            <b>{loading ? "—" : overdue}</b>
                        </div>

                        <div className="reminder-item">
                            <div className="reminder-icon today-icon">
                                <Clock3 size={18} />
                            </div>

                            <div>
                                <strong>Due today</strong>
                                <span>Need your attention today</span>
                            </div>

                            <b>{loading ? "—" : dueToday}</b>
                        </div>

                        <div className="reminder-item">
                            <div className="reminder-icon upcoming-icon">
                                <CalendarDays size={18} />
                            </div>

                            <div>
                                <strong>Upcoming</strong>
                                <span>Future deadlines</span>
                            </div>

                            <b>{loading ? "—" : upcoming}</b>
                        </div>
                    </div>
                </div>

            </section>

            {/* RECENT TASKS */}
            <section className="dashboard-panel recent-panel">
                <div className="panel-heading">
                    <div>
                        <h3>Recent tasks</h3>
                        <p>Your latest additions</p>
                    </div>

                    <ListTodo size={19} />
                </div>

                {loading ? (
                    <div className="dashboard-empty">
                        Loading your tasks...
                    </div>
                ) : recentTasks.length === 0 ? (
                    <div className="dashboard-empty">
                        <Circle size={27} />
                        <strong>No tasks yet</strong>
                        <span>Your tasks will appear here once you add them.</span>
                    </div>
                ) : (
                    <div className="recent-task-list">
                        {recentTasks.map(task => (
                            <div className="recent-task" key={task.id}>
                                <div className={`recent-task-status ${
                                    task.completed ? "is-completed" : ""
                                }`}>
                                    {task.completed
                                        ? <CheckCircle2 size={19} />
                                        : <Circle size={19} />
                                    }
                                </div>

                                <div className="recent-task-info">
                                    <strong className={
                                        task.completed ? "task-done" : ""
                                    }>
                                        {task.text}
                                    </strong>

                                    <span>
                                        {task.category || "Uncategorized"}
                                        {" · "}
                                        {task.priority || "Normal"} priority
                                    </span>
                                </div>

                                <span className={`task-status-label ${
                                    task.completed ? "completed-label" : "pending-label"
                                }`}>
                                    {task.completed ? "Completed" : "Pending"}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </section>

        </div>
    );
}

export default Dashboard;

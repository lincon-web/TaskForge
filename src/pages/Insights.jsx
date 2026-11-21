
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import {
    ListTodo,
    CheckCircle2,
    Clock3,
    AlertCircle,
    TrendingUp,
    BookOpen,
    Briefcase,
    User,
    Lightbulb,
    Activity,
    Heart
} from "lucide-react";
import "./Insights.css";

function Insights() {
    const { user, isGuest } = useAuth();

    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadTasks = async () => {
            setLoading(true);

            try {
                if (isGuest) {
                    const storedTasks = JSON.parse(
                        localStorage.getItem("taskforge-guest-tasks") || "[]"
                    );

                    setTasks(storedTasks.map((task) => ({
                        ...task,
                        createdAt: task.createdAt || task.created_at
                    })));
                } else if (user?.id) {
                    const { data, error } = await supabase
                        .from("tasks")
                        .select("id, title, category, priority, due_date, completed, created_at")
                        .eq("user_id", user.id);

                    if (error) throw error;

                    setTasks((data || []).map((task) => ({
                        id: task.id,
                        text: task.title,
                        category: task.category,
                        priority: task.priority,
                        dueDate: task.due_date || "",
                        completed: task.completed,
                        createdAt: task.created_at
                    })));
                }
            } catch (error) {
                console.error("Error loading insights:", error);
            } finally {
                setLoading(false);
            }
        };

        loadTasks();
    }, [user?.id, isGuest]);

    const today = new Date();
    const todayKey = today.toISOString().split("T")[0];

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((task) => task.completed).length;
    const pendingTasks = tasks.filter((task) => !task.completed).length;

    const overdueTasks = tasks.filter((task) =>
        !task.completed && task.dueDate && task.dueDate < todayKey
    ).length;

    const completionRate = totalTasks
        ? Math.round((completedTasks / totalTasks) * 100)
        : 0;

    // Weekly activity: tasks created during the last seven days
    const weeklyActivity = Array.from({ length: 7 }, (_, index) => {
        const date = new Date();
        date.setDate(today.getDate() - (6 - index));

        const dateKey = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

        const count = tasks.filter((task) => {
            if (!task.createdAt) return false;
            return task.createdAt.slice(0, 10) === dateKey;
        }).length;

        return {
            day: date.toLocaleDateString("en-US", { weekday: "short" }),
            count
        };
    });

    const maxActivity = Math.max(
        ...weeklyActivity.map((day) => day.count),
        1
    );

   const categories = [
    { name: "Educational", icon: BookOpen },
    { name: "Work", icon: Briefcase },
    { name: "Personal", icon: User },
    { name: "Fitness", icon: Activity },
    { name: "Health", icon: Heart }
]
    .map((category) => {
        const categoryTasks = tasks.filter(
            (task) => task.category?.toLowerCase() === category.name.toLowerCase()
        );

        return {
            ...category,
            total: categoryTasks.length,
            completed: categoryTasks.filter((task) => task.completed).length
        };
    });

    
// SMART INSIGHTS — DYNAMIC OBSERVATIONS
const insights = [];

if (totalTasks === 0) {
    insights.push(
        "Your productivity journey starts here. Add tasks to begin tracking your progress."
    );
} else {
    // Completion performance
    if (completionRate >= 80) {
        insights.push(
            `Excellent performance! You've completed ${completionRate}% of your tasks. Keep maintaining this consistency.`
        );
    } else if (completionRate >= 50) {
        insights.push(
            `You're making progress with a ${completionRate}% completion rate. Focus on clearing your remaining tasks.`
        );
    } else {
        insights.push(
            `Your completion rate is ${completionRate}%. Try breaking pending tasks into smaller, manageable steps.`
        );
    }

    // Overdue tasks
    if (overdueTasks > 0) {
        insights.push(
            `You have ${overdueTasks} overdue ${overdueTasks === 1 ? "task" : "tasks"}. Review these deadlines and prioritise what needs attention.`
        );
    } else {
        insights.push(
            "Great deadline management! You currently have no overdue tasks."
        );
    }

    // Pending workload
    if (pendingTasks > 0) {
        insights.push(
            `You have ${pendingTasks} unfinished tasks. Consider setting aside dedicated time to work through them.`
        );
    } else {
        insights.push(
            "All your tasks are completed. You're currently on top of your workload!"
        );
    }

    // Most active category
    const mostUsedCategory = [...categories]
        .filter((category) => category.total > 0)
        .sort((a, b) => b.total - a.total)[0];

    if (mostUsedCategory) {
        insights.push(
            `${mostUsedCategory.name} is your most active category, with ${mostUsedCategory.total} tasks.`
        );
    }

    // Most active day based on task creation
    const mostActiveDay = [...weeklyActivity]
        .filter((day) => day.count > 0)
        .sort((a, b) => b.count - a.count)[0];

    if (mostActiveDay) {
        insights.push(
            `${mostActiveDay.day} was your most active task-creation day this week, with ${mostActiveDay.count} tasks added.`
        );
    } else {
        insights.push(
            "You haven't added any tasks in the last seven days. Start planning your upcoming work."
        );
    }
}


    const statCards = [
        {
            label: "Total Tasks",
            value: totalTasks,
            icon: ListTodo,
            color: "blue"
        },
        {
            label: "Completed",
            value: completedTasks,
            icon: CheckCircle2,
            color: "green"
        },
        {
            label: "Pending",
            value: pendingTasks,
            icon: Clock3,
            color: "orange"
        },
        {
            label: "Overdue",
            value: overdueTasks,
            icon: AlertCircle,
            color: "red"
        }
    ];

    if (loading) {
        return (
            <div className="insights-page">
                <div className="insights-loading">Loading your insights...</div>
            </div>
        );
    }

    return (
        <div className="insights-page">
            <div className="insights-header">
                <div>
                    <h1>Insights</h1>
                    <p>Understand your productivity and track your progress.</p>
                </div>
                <div className="insights-header-icon">
                    <Activity size={22} />
                </div>
            </div>

            {/* OVERVIEW */}
            <section className="insights-section">
                <div className="insights-section-heading">
                    <h2>Productivity Overview</h2>
                    <p>Your overall task performance</p>
                </div>

                <div className="insights-stats-grid">
                    {statCards.map((stat) => {
                        const Icon = stat.icon;

                        return (
                            <div className="insights-stat-card" key={stat.label}>
                                <div className={`insights-stat-icon ${stat.color}`}>
                                    <Icon size={20} />
                                </div>
                                <div>
                                    <span>{stat.label}</span>
                                    <h3>{stat.value}</h3>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* COMPLETION RATE */}
            <section className="insights-section">
                <div className="insights-section-heading">
                    <h2>Completion Rate</h2>
                    <p>How much of your workload you've completed</p>
                </div>

                <div className="insights-completion-card">
                    <div className="insights-completion-info">
                        <div>
                            <span>Overall completion</span>
                            <h3>{completionRate}%</h3>
                        </div>
                        <TrendingUp size={25} />
                    </div>

                    <div className="insights-progress-track">
                        <div
                            className="insights-progress-fill"
                            style={{ width: `${completionRate}%` }}
                        />
                    </div>

                    <p>
                        {completedTasks} completed out of {totalTasks} total tasks
                    </p>
                </div>
            </section>

            {/* WEEKLY ACTIVITY */}
            <section className="insights-section">
                <div className="insights-section-heading">
                    <h2>Weekly Activity</h2>
                    <p>Tasks created over the last seven days</p>
                </div>

                <div className="insights-chart-card">
                    <div className="insights-chart">
                        {weeklyActivity.map((day) => (
                            <div className="insights-chart-column" key={day.day}>
                                <span className="insights-chart-value">
                                    {day.count}
                                </span>

                                <div className="insights-chart-bar-area">
                                    <div
                                        className="insights-chart-bar"
                                        style={{
                                            height: `${(day.count / maxActivity) * 100}%`
                                        }}
                                    />
                                </div>

                                <span className="insights-chart-label">
                                    {day.day}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* CATEGORY BREAKDOWN */}
            <section className="insights-section">
                <div className="insights-section-heading">
                    <h2>Category Breakdown</h2>
                    <p>See where your tasks are concentrated</p>
                </div>

                <div className="insights-category-grid">
                    {categories.map((category) => {
                        const Icon = category.icon;
                        const percentage = category.total
                            ? Math.round((category.completed / category.total) * 100)
                            : 0;

                        return (
                            <div className="insights-category-card" key={category.name}>
                                <div className="insights-category-top">
                                    <div className="insights-category-icon">
                                        <Icon size={20} />
                                    </div>
                                    <span>{category.name}</span>
                                </div>

                                <h3>{category.total}</h3>
                                <p>
                                    {category.completed} completed · {percentage}% completion
                                </p>

                                <div className="insights-category-track">
                                    <div
                                        className="insights-category-fill"
                                        style={{ width: `${percentage}%` }}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* SMART INSIGHTS */}
            <section className="insights-section">
                <div className="insights-section-heading">
                    <h2>Smart Insights</h2>
                    <p>Observations based on your productivity data</p>
                </div>

                <div className="insights-observations">
                    {insights.map((insight, index) => (
                        <div className="insights-observation" key={index}>
                            <div className="insights-observation-icon">
                                <Lightbulb size={19} />
                            </div>
                            <p>{insight}</p>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    );
}

export default Insights;

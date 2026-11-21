import { useEffect, useState } from "react";

import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import {
    listGuestTasks,
    saveGuestTask,
    deleteGuestTask
} from "../lib/guestWorkspace";
import {
    Plus,
    Search,
    ListTodo,
    Clock3,
    CheckCircle2,
    Circle,
    CalendarDays,
    SlidersHorizontal,
    Pencil,
    Trash2
} from "lucide-react";

import "./Tasks.css";

function Tasks() {

const getDeadlineStatus = (task) => {
    if (!task.dueDate || task.completed) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dueDate = new Date(`${task.dueDate}T00:00:00`);

    const difference = Math.round(
        (dueDate - today) / (1000 * 60 * 60 * 24)
    );

    if (difference < 0) return "Overdue";
    if (difference === 0) return "Due today";
    if (difference === 1) return "Tomorrow";

    return null;
};

    const [activeFilter, setActiveFilter] = useState("All Tasks");
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState("newest");
    const [showTaskModal, setShowTaskModal] = useState(false);
    const [taskTitle, setTaskTitle] = useState("");
    const [taskCategory, setTaskCategory] = useState("Educational");
    const [taskPriority, setTaskPriority] = useState("Medium");
    const [taskDueDate, setTaskDueDate] = useState("");
    const today = new Date();
    const minDueDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
].join("-");
    const [taskDueTime, setTaskDueTime] = useState("");
    const filters = [
        "All Tasks",
        "Pending",
        "Completed"
    ];

    const { user, isGuest } = useAuth();

    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [taskError, setTaskError] = useState("");
    const [editingTask, setEditingTask] = useState(null);
    const [deletingTask, setDeletingTask] = useState(null);

    const totalTasks = tasks.length;

const completedTasks = tasks.filter(
    (task) => task.completed
).length;

const pendingTasks = totalTasks - completedTasks;
  const filteredTasks = tasks
    .filter((task) => {
        const matchesFilter =
            activeFilter === "All Tasks" ||
            (activeFilter === "Pending" && !task.completed) ||
            (activeFilter === "Completed" && task.completed);

        const matchesSearch = task.text
            .toLowerCase()
            .includes(searchQuery.toLowerCase());

        return matchesFilter && matchesSearch;
    })
    .sort((a, b) => {
        switch (sortBy) {
            case "oldest":
                return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);

            case "priority":
                return (
                    { High: 3, Medium: 2, Low: 1 }[b.priority] -
                    { High: 3, Medium: 2, Low: 1 }[a.priority]
                );

            case "dueDate":
                if (!a.dueDate) return 1;
                if (!b.dueDate) return -1;
                return new Date(a.dueDate) - new Date(b.dueDate);

            case "newest":
            default:
                return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        }
    });

    const loadTasks = async () => {
    setLoading(true);
    setTaskError("");

    if (user) {
        const { data, error } = await supabase
            .from("tasks")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false });

        if (error) {
            setTaskError("Unable to load your tasks. Please try again.");
            console.error("Task loading error:", error);
        } else {
            const formattedTasks = data.map((task) => ({
                id: String(task.id),
                text: task.title,
                category: task.category,
                priority: task.priority,
                dueDate: task.due_date || "",
                dueTime: task.due_time || "",
                completed: task.completed,
                createdAt: task.created_at
            }));

            setTasks(formattedTasks);
        }

} else if (isGuest) {
    try {
        const guestTasks = await listGuestTasks();

        setTasks(guestTasks);

        // Keep local storage as an offline cache
        localStorage.setItem(
            "taskforge-guest-tasks",
            JSON.stringify(guestTasks)
        );
    } catch (error) {
        console.error("Guest task loading error:", error);

        setTaskError(
            "Unable to load your guest tasks. Please try again."
        );
    }
}

    setLoading(false);
};

useEffect(() => {
    loadTasks();
}, [user?.id, isGuest]);

const handleEditClick = (task) => {
    setEditingTask(task);

    setTaskTitle(task.text);
    setTaskCategory(task.category);
    setTaskPriority(task.priority);
    setTaskDueDate(task.dueDate || "");
    setTaskDueTime(task.dueTime || "");

    setTaskError("");
    setShowTaskModal(true);
};


const handleCreateTask = async (event) => {
    event.preventDefault();

    if (!taskTitle.trim() || saving) return;

    setSaving(true);
    setTaskError("");

    try {
       const taskData = {
    title: taskTitle.trim(),
    category: taskCategory,
    priority: taskPriority,
    due_date: taskDueDate || null,
    due_time: taskDueTime || null,
};

        if (editingTask) {
            // UPDATE EXISTING TASK
            if (user) {
                const { data, error } = await supabase
                    .from("tasks")
                    .update(taskData)
                    .eq("id", editingTask.id)
                    .eq("user_id", user.id)
                    .select()
                    .single();

                if (error) throw error;

                setTasks((previousTasks) =>
                    previousTasks.map((task) =>
                        task.id === editingTask.id
                            ? {
                                id: String(data.id),
                                text: data.title,
                                category: data.category,
                                priority: data.priority,
                                dueDate: data.due_date || "",
                                dueTime: data.due_time || "",
                                completed: data.completed,
                                createdAt: data.created_at
                            }
                            : task
                    )
                );

    } else if (isGuest) {
    const updatedTask = {
        ...editingTask,
        text: taskData.title,
        category: taskData.category,
        priority: taskData.priority,
        dueDate: taskData.due_date || "",
        dueTime: taskData.due_time || ""
    };

    await saveGuestTask(updatedTask);

    const updatedTasks = tasks.map((task) =>
        task.id === editingTask.id ? updatedTask : task
    );

    setTasks(updatedTasks);

    localStorage.setItem(
        "taskforge-guest-tasks",
        JSON.stringify(updatedTasks)
    );
}

        } else {
            // CREATE NEW TASK
            const newTask = {
                ...taskData,
                completed: false
            };

            if (user) {
                const { data, error } = await supabase
                    .from("tasks")
                    .insert({
                        ...newTask,
                        user_id: user.id
                    })
                    .select()
                    .single();

                if (error) throw error;

                setTasks((previousTasks) => [
                    {
                        id: String(data.id),
                        text: data.title,
                        category: data.category,
                        priority: data.priority,
                        dueDate: data.due_date || "",
                        dueTime: data.due_time || "",
                        completed: data.completed,
                        createdAt: data.created_at
                    },
                    ...previousTasks
                ]);

        } else if (isGuest) {
    const guestTask = {
        id: globalThis.crypto?.randomUUID
            ? globalThis.crypto.randomUUID()
            : `task-${Date.now()}`,
        text: newTask.title,
        category: newTask.category,
        priority: newTask.priority,
        dueDate: newTask.due_date || "",
        dueTime: newTask.due_time || "",
        completed: false,
        createdAt: new Date().toISOString()
    };

    // Save to the server first
    await saveGuestTask(guestTask);

    const updatedTasks = [guestTask, ...tasks];

    setTasks(updatedTasks);

    localStorage.setItem(
        "taskforge-guest-tasks",
        JSON.stringify(updatedTasks)
    );
}
        }

        // RESET FORM
        setTaskTitle("");
        setTaskCategory("Educational");
        setTaskPriority("Medium");
        setTaskDueDate("");
        setTaskDueTime("");
        setEditingTask(null);
        setShowTaskModal(false);

    } catch (error) {
        console.error("Task save error:", error);
        setTaskError(
            error.message || "Unable to save task. Please try again."
        );
    } finally {
        setSaving(false);
    }
};


const handleToggleComplete = async (task) => {
    const updatedStatus = !task.completed;

    try {
        if (user) {
            const { error } = await supabase
                .from("tasks")
                .update({ completed: updatedStatus })
                .eq("id", task.id)
                .eq("user_id", user.id);

            if (error) throw error;

        } else if (isGuest) {
            const updatedTask = {
                ...task,
                completed: updatedStatus
            };

            // Save the completion status to the server
            await saveGuestTask(updatedTask);

            const updatedTasks = tasks.map((item) =>
                item.id === task.id ? updatedTask : item
            );

            localStorage.setItem(
                "taskforge-guest-tasks",
                JSON.stringify(updatedTasks)
            );
        }

        setTasks((previousTasks) =>
            previousTasks.map((item) =>
                item.id === task.id
                    ? { ...item, completed: updatedStatus }
                    : item
            )
        );

    } catch (error) {
        console.error("Task update error:", error);
        setTaskError(
            "Unable to update task status. Please try again."
        );
    }
};


const handleDeleteTask = async () => {
    if (!deletingTask || saving) return;

    setSaving(true);
    setTaskError("");

    try {
        if (user) {
            const { error } = await supabase
                .from("tasks")
                .delete()
                .eq("id", deletingTask.id)
                .eq("user_id", user.id);

            if (error) throw error;

        } else if (isGuest) {
            // Delete from the server first
            await deleteGuestTask(deletingTask.id);

            const updatedTasks = tasks.filter(
                (task) => task.id !== deletingTask.id
            );

            localStorage.setItem(
                "taskforge-guest-tasks",
                JSON.stringify(updatedTasks)
            );
        }

        setTasks((previousTasks) =>
            previousTasks.filter(
                (task) => task.id !== deletingTask.id
            )
        );

        setDeletingTask(null);

    } catch (error) {
        console.error("Task deletion error:", error);
        setTaskError(
            error.message || "Unable to delete task. Please try again."
        );
    } finally {
        setSaving(false);
    }
};

    return (
        <div className="tasks-page">

            {/* TASK OVERVIEW */}
            <section className="tasks-overview">
                <div className="tasks-overview-card">
                    <div className="tasks-overview-icon total">
                        <ListTodo size={21} />
                    </div>
                    <span>Total tasks</span>
                    <strong>{totalTasks}</strong>
                </div>

                <div className="tasks-overview-card">
                    <div className="tasks-overview-icon pending">
                        <Clock3 size={21} />
                    </div>
                    <span>Pending</span>
                    <strong>{pendingTasks}</strong>
                </div>

                <div className="tasks-overview-card">
                    <div className="tasks-overview-icon completed">
                        <CheckCircle2 size={21} />
                    </div>
                    <span>Completed</span>
                    <strong>{completedTasks}</strong>
                </div>
            </section>

            {/* TASK TOOLBAR */}
            <section className="tasks-toolbar">
                <div className="tasks-filters">
                    {filters.map((filter) => (
                        <button
                            key={filter}
                            className={`tasks-filter ${
                                activeFilter === filter ? "active" : ""
                            }`}
                            onClick={() => setActiveFilter(filter)}
                        >
                            {filter}
                        </button>
                    ))}
                </div>

                <div className="tasks-toolbar-actions">
                    <div className="tasks-search">
                        <Search size={17} />
                        <div className="tasks-sort">
    <SlidersHorizontal size={15} />

    <select
        value={sortBy}
        onChange={(event) => setSortBy(event.target.value)}
        aria-label="Sort tasks"
    >
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
        <option value="priority">Highest priority</option>
        <option value="dueDate">Earliest due date</option>
    </select>
</div>
                        <input
                            type="text"
                            placeholder="Search tasks..."
                            value={searchQuery}
                            onChange={(event) =>
                                setSearchQuery(event.target.value)
                            }
                        />
                    </div>

                    <button
    className="tasks-add-button"
    onClick={() => setShowTaskModal(true)}
>
    <Plus size={18} />
    <span>Add Task</span>
</button>
                </div>
            </section>

            {/* TASK LIST */}
            <section className="tasks-list-panel">
                <div className="tasks-list-heading">
                    <div>
                        <h3>
                            {activeFilter === "All Tasks"
                                ? "All Tasks"
                                : activeFilter}
                        </h3>
                        <p>Manage and track your productivity</p>
                    </div>
                </div>

             {loading ? (
    <div className="tasks-empty">
        <p>Loading your tasks...</p>
    </div>
) : filteredTasks.length === 0 ? (
    <div className="tasks-empty">
        <div className="tasks-empty-icon">
            <Circle size={28} />
        </div>

        <h3>
            {searchQuery
                ? "No matching tasks found"
                : activeFilter === "Completed"
                ? "No completed tasks yet"
                : activeFilter === "Pending"
                ? "No pending tasks"
                : "No tasks found"}
        </h3>

        <p>
            {searchQuery
                ? "Try adjusting your search."
                : "Your tasks will appear here once you start adding them."}
        </p>
    </div>

                ) : (
                    <div className="tasks-list">
                        {filteredTasks.map((task) => (
                            <div className="task-row" key={task.id}>
                             <button
    type="button"
    className="task-row-status"
    onClick={() => handleToggleComplete(task)}
    aria-label={task.completed ? "Mark as pending" : "Mark as completed"}
>
    {task.completed
        ? <CheckCircle2 size={20} />
        : <Circle size={20} />
    }
</button>

                                <div className="task-row-content">
                                    <strong>{task.text}</strong>

                                    <div className="task-row-meta">
                                        <span>{task.category}</span>
                                        <span className={`task-priority-badge ${task.priority.toLowerCase()}`}>
    {task.priority} priority
</span>
                                     <span className="task-due-date">
    <CalendarDays size={14} />
    {task.dueDate || "No deadline"}
</span>

{getDeadlineStatus(task) && (
    <span
        className={`task-deadline-badge ${getDeadlineStatus(task)
            .toLowerCase()
            .replace(" ", "-")}`}
    >
        {getDeadlineStatus(task)}
    </span>
)}
                                        {task.dueTime && (
    <span>
        <Clock3 size={14} />
        {task.dueTime}
    </span>
)}
                                    </div>
                                </div>

                             <div className="task-row-actions">
    <span className={
        task.completed
            ? "task-row-completed"
            : "task-row-pending"
    }>
        {task.completed ? "Completed" : "Pending"}
    </span>

    <button
        type="button"
        className="task-action-button edit"
        onClick={() => handleEditClick(task)}
        aria-label="Edit task"
        title="Edit task"
    >
        <Pencil size={15} />
    </button>

    <button
        type="button"
        className="task-action-button delete"
        onClick={() => setDeletingTask(task)}
        aria-label="Delete task"
        title="Delete task"
    >
        <Trash2 size={15} />
    </button>
</div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {showTaskModal && (
                <div className="task-modal-overlay">
                    <div className="task-modal">
                        <div className="task-modal-header">
                            <div>
                                <h2>{editingTask ? "Edit task" : "Create a new task"}</h2>
<p>
    {editingTask
        ? "Update your task details."
        : "Add something you want to accomplish."}
</p>
                            </div>

                            <button
                                type="button"
                                className="task-modal-close"
                                onClick={() => setShowTaskModal(false)}
                            >
                                ×
                            </button>
                        </div>

                <form className="task-form" onSubmit={handleCreateTask}>
                            <div className="task-form-group">
                                <label>Task title</label>
                                <input
                                    type="text"
                                    placeholder="What needs to get done?"
                                    value={taskTitle}
                                    onChange={(event) => setTaskTitle(event.target.value)}
                                    required
                                />
                            </div>

                            <div className="task-form-row">
                                <div className="task-form-group">
                                    <label>Category</label>
                                    <select
                                        value={taskCategory}
                                        onChange={(event) => setTaskCategory(event.target.value)}
                                    >
                                        <option>Educational</option>
                                        <option>Work</option>
                                        <option>Personal</option>
                                        <option>Fitness</option>
                                        <option>Health</option>
                                    </select>
                                </div>

                                <div className="task-form-group">
                                    <label>Priority</label>
                                    <select
                                        value={taskPriority}
                                        onChange={(event) => setTaskPriority(event.target.value)}
                                    >
                                        <option>Low</option>
                                        <option>Medium</option>
                                        <option>High</option>
                                    </select>
                                </div>
                            </div>

                            <div className="task-form-group">
                                <label>Due date</label>
                              <input
    type="date"
    min={minDueDate}
    value={taskDueDate}
    onChange={(event) => setTaskDueDate(event.target.value)}
/>
                            </div>

                            <div className="task-form-group">
    <label>Due time <span>(Optional)</span></label>
    <input
        type="time"
        value={taskDueTime}
        onChange={(event) => setTaskDueTime(event.target.value)}
    />
</div>

{taskError && (
    <p className="task-error-message">
        {taskError}
    </p>
)}

                            <div className="task-form-actions">
                                <button
                                    type="button"
                                    className="task-cancel-button"
                                    onClick={() => setShowTaskModal(false)}
                                >
                                    Cancel
                                </button>

                                <button
    type="submit"
    className="task-create-button"
    disabled={saving}
>
    {saving
    ? "Saving..."
    : editingTask
    ? "Save Changes"
    : "Create Task"}
</button>
                            </div>
                        </form>
                    </div>
                </div>
                      )}

            {deletingTask && (
                <div className="task-modal-overlay">
                    <div className="task-delete-modal">
                        <div className="task-delete-icon">
                            <Trash2 size={23} />
                        </div>

                        <h2>Delete this task?</h2>

                        <p>
                            Are you sure you want to delete
                            <strong> "{deletingTask.text}"</strong>?
                            This action cannot be undone.
                        </p>

                        {taskError && (
                            <p className="task-error-message">
                                {taskError}
                            </p>
                        )}

                        <div className="task-form-actions">
                            <button
                                type="button"
                                className="task-cancel-button"
                                onClick={() => {
                                    setDeletingTask(null);
                                    setTaskError("");
                                }}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="task-delete-confirm"
                                onClick={handleDeleteTask}
                                disabled={saving}
                            >
                                {saving ? "Deleting..." : "Delete Task"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}

export default Tasks;

import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import {
    ChevronLeft,
    ChevronRight,
    CalendarDays,
    Clock3,
    Plus,
    ListTodo
} from "lucide-react";

import "./Planner.css";

function Planner() {
    const [view, setView] = useState("Day");
    const [selectedDate, setSelectedDate] = useState(new Date());

    // AUTHENTICATION
const { user, isGuest } = useAuth();

// TASK DATA
const [tasks, setTasks] = useState([]);
const [tasksLoading, setTasksLoading] = useState(true);
const [taskError, setTaskError] = useState("");

// SCHEDULING FORM
const [showScheduleModal, setShowScheduleModal] = useState(false);

const [scheduleForm, setScheduleForm] = useState({
    taskId: "",
    scheduledDate: "",
    startTime: "",
    endTime: ""
});

const [scheduleError, setScheduleError] = useState("");
const [scheduleSaving, setScheduleSaving] = useState(false);

// LOAD EXISTING TASKS
const loadPlannerTasks = async () => {
    setTasksLoading(true);
    setTaskError("");

    try {
        if (user) {
            const { data, error } = await supabase
                .from("tasks")
                .select("*")
                .eq("user_id", user.id)
                .order("created_at", { ascending: false });

            if (error) throw error;

            const formattedTasks = data.map((task) => ({
    id: String(task.id),
    text: task.title,
    category: task.category,
    priority: task.priority,

    // DEADLINE INFORMATION
    dueDate: task.due_date || "",
    dueTime: task.duetime || "",

    // SCHEDULING INFORMATION
    scheduledDate: task.scheduled_date || "",
    startTime: task.start_time || "",
    endTime: task.end_time || "",

    completed: task.completed,
    createdAt: task.created_at
}));

            setTasks(formattedTasks);

        } else if (isGuest) {
            const savedTasks = JSON.parse(
                localStorage.getItem("taskforge-guest-tasks") || "[]"
            );

            setTasks(savedTasks);
        } else {
            setTasks([]);
        }

    } catch (error) {
        console.error("Planner task loading error:", error);
        setTaskError("Unable to load your scheduled tasks.");
    } finally {
        setTasksLoading(false);
    }
};

// LOAD WHEN ACCOUNT CHANGES
useEffect(() => {
    loadPlannerTasks();
}, [user?.id, isGuest]);

// SAVE SCHEDULED TASK
const saveScheduledTask = async () => {
  setScheduleError("");

    // VALIDATION
    if (
        !scheduleForm.taskId ||
        !scheduleForm.scheduledDate ||
        !scheduleForm.startTime ||
        !scheduleForm.endTime
    ) {
        setScheduleError("Please complete all scheduling fields.");
        return;
    }

    if (scheduleForm.endTime <= scheduleForm.startTime) {
        setScheduleError("End time must be later than start time.");
        return;
    }

    // PREVENT OVERLAPPING SESSIONS
const newStart = scheduleForm.startTime;
const newEnd = scheduleForm.endTime;

const hasOverlap = tasks.some((task) => {
    if (
        !task.scheduledDate ||
        !task.startTime ||
        !task.endTime
    ) {
        return false;
    }

    // Ignore the task currently being rescheduled
    if (String(task.id) === String(scheduleForm.taskId)) {
        return false;
    }

    // Only compare sessions on the same date
    if (task.scheduledDate !== scheduleForm.scheduledDate) {
        return false;
    }

    return (
        newStart < task.endTime.slice(0, 5) &&
        newEnd > task.startTime.slice(0, 5)
    );
});

if (hasOverlap) {
    setScheduleError(
        "This time overlaps with another scheduled session."
    );
    return;
}

    setScheduleSaving(true);

    try {
        const scheduledData = {
            scheduledDate: scheduleForm.scheduledDate,
            startTime: scheduleForm.startTime,
            endTime: scheduleForm.endTime
        };

        if (user) {
            const { error } = await supabase
                .from("tasks")
                .update({
                    scheduled_date: scheduledData.scheduledDate,
                    start_time: scheduledData.startTime,
                    end_time: scheduledData.endTime
                })
                .eq("id", scheduleForm.taskId)
                .eq("user_id", user.id);

            if (error) throw error;

        } else if (isGuest) {
            const savedTasks = JSON.parse(
                localStorage.getItem("taskforge-guest-tasks") || "[]"
            );

            const updatedTasks = savedTasks.map((task) =>
                String(task.id) === String(scheduleForm.taskId)
                    ? { ...task, ...scheduledData }
                    : task
            );

            localStorage.setItem(
                "taskforge-guest-tasks",
                JSON.stringify(updatedTasks)
            );
        }

        // UPDATE PLANNER STATE
        setTasks((previousTasks) =>
            previousTasks.map((task) =>
                String(task.id) === String(scheduleForm.taskId)
                    ? { ...task, ...scheduledData }
                    : task
            )
        );

        // SHOW THE SCHEDULED DAY
        const scheduledDay = new Date(
            `${scheduleForm.scheduledDate}T00:00:00`
        );

        setSelectedDate(scheduledDay);
        setView("Day");

        // CLOSE AND RESET MODAL
        setShowScheduleModal(false);

        setScheduleForm({
            taskId: "",
            scheduledDate: "",
            startTime: "",
            endTime: ""
        });

    } catch (error) {
        console.error("Task scheduling error:", error);
        setScheduleError("Unable to schedule this task. Please try again.");
    } finally {
        setScheduleSaving(false);
    }
};

    // GET THE START OF THE WEEK (MONDAY)
const getWeekStart = (date) => {
    const result = new Date(date);
    const day = result.getDay();

    const difference = day === 0 ? -6 : 1 - day;

    result.setDate(result.getDate() + difference);
    result.setHours(0, 0, 0, 0);

    return result;
};

// GENERATE THE SEVEN DAYS OF THE WEEK
const getWeekDays = (date) => {
    const weekStart = getWeekStart(date);

    return Array.from({ length: 7 }, (_, index) => {
        const day = new Date(weekStart);
        day.setDate(weekStart.getDate() + index);

        return day;
    });
};

const weekDays = getWeekDays(selectedDate);
// GENERATE MONTH CALENDAR DAYS
const getMonthDays = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    // Monday-based calendar
    const startOffset = (firstDay.getDay() + 6) % 7;

    const days = [];

    for (let i = 0; i < startOffset; i++) {
        days.push(null);
    }

    for (let day = 1; day <= lastDay.getDate(); day++) {
        days.push(new Date(year, month, day));
    }

    return days;
};

const monthDays = getMonthDays(selectedDate);



const isSameDay = (date1, date2) => {
    return (
        date1.getFullYear() === date2.getFullYear() &&
        date1.getMonth() === date2.getMonth() &&
        date1.getDate() === date2.getDate()
    );
};

const isToday = (date) => isSameDay(date, new Date());

// TASKS DUE ON THE SELECTED DAY
const selectedDayTasks = tasks.filter((task) => {
    if (!task.dueDate) return false;

    const taskDate = new Date(`${task.dueDate}T00:00:00`);

    return isSameDay(taskDate, selectedDate);
});

// SCHEDULED SESSIONS FOR THE SELECTED DAY
const selectedDaySessions = tasks.filter((task) => {
    if (!task.scheduledDate) return false;

    const scheduledDate = new Date(
        `${task.scheduledDate}T00:00:00`
    );

    return isSameDay(scheduledDate, selectedDate);
});

// PLANNER OVERVIEW STATISTICS
const today = new Date();

const todaySessions = tasks.filter((task) => {
    if (!task.scheduledDate) return false;

    const scheduledDate = new Date(
        `${task.scheduledDate}T00:00:00`
    );

    return isSameDay(scheduledDate, today);
});

const scheduledTodayCount = todaySessions.length;

const completedTodayCount = todaySessions.filter(
    (task) => task.completed
).length;

const plannedMinutes = todaySessions.reduce((total, task) => {
    if (!task.startTime || !task.endTime) return total;

    const [startHours, startMinutes] = task.startTime
        .slice(0, 5)
        .split(":")
        .map(Number);

    const [endHours, endMinutes] = task.endTime
        .slice(0, 5)
        .split(":")
        .map(Number);

    return total +
        (endHours * 60 + endMinutes) -
        (startHours * 60 + startMinutes);
}, 0);

const plannedHours = (plannedMinutes / 60).toFixed(1);

const isPastDate = (date) => {
    const checkDate = new Date(date);
    const today = new Date();

    checkDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    return checkDate < today;
};

    const formatDate = (date) => {
        return date.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric"
        });
    };

    const changeDate = (amount) => {
        const nextDate = new Date(selectedDate);

        if (view === "Day") {
            nextDate.setDate(nextDate.getDate() + amount);
        } else if (view === "Week") {
            nextDate.setDate(nextDate.getDate() + amount * 7);
        } else {
            nextDate.setMonth(nextDate.getMonth() + amount);
        }

        setSelectedDate(nextDate);
    };

    return (
        <div className="planner-page">

            {/* PLANNER OVERVIEW */}
            <div className="planner-overview">
                <div className="planner-overview-text">
                    <span className="planner-eyebrow">
                        STAY ORGANIZED
                    </span>

                    <h2>Plan your time.</h2>

                    <p>
                        Organize your schedule and make every day count.
                    </p>
                </div>

      <button
    className="planner-add-button"
    onClick={() => {
        setScheduleError("");
        setShowScheduleModal(true);
    }}
>
    <Plus size={18} />
    <span>Schedule a task</span>
</button>
</div>
            {/* PLANNER STATISTICS */}
            <div className="planner-stats">
                <div className="planner-stat-card">
                    <div className="planner-stat-icon blue">
                        <CalendarDays size={20} />
                    </div>

                    <div>
                        <strong>{scheduledTodayCount}</strong>
                        <span>Scheduled today</span>
                    </div>
                </div>

                <div className="planner-stat-card">
                    <div className="planner-stat-icon purple">
                        <Clock3 size={20} />
                    </div>

                    <div>
                        <strong>{plannedHours}h</strong>
                        <span>Planned hours</span>
                    </div>
                </div>

                <div className="planner-stat-card">
                    <div className="planner-stat-icon green">
                        <ListTodo size={20} />
                    </div>

                    <div>
                        <strong>{completedTodayCount}</strong>
                        <span>Completed today</span>
                    </div>
                </div>
            </div>

            {/* CALENDAR TOOLBAR */}
            <div className="planner-calendar">

                <div className="planner-calendar-header">
                    <div className="planner-calendar-navigation">
                        <h2>{formatDate(selectedDate)}</h2>

                        <div className="planner-navigation-buttons">
                            <button onClick={() => changeDate(-1)}>
                                <ChevronLeft size={18} />
                            </button>

                            <button
                                className="planner-today-button"
                                onClick={() => setSelectedDate(new Date())}
                            >
                                Today
                            </button>

                            <button onClick={() => changeDate(1)}>
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </div>

                    <div className="planner-view-switch">
                        {["Day", "Week", "Month"].map((item) => (
                            <button
                                key={item}
                                className={view === item ? "active" : ""}
                                onClick={() => setView(item)}
                            >
                                {item}
                            </button>
                        ))}
                    </div>
                </div>

          
{/* WEEK VIEW */}
{view === "Week" && (
    <div className="planner-calendar-content planner-week-content">

        <div className="planner-week-grid">

            {weekDays.map((day) => (
                <button
                    key={day.toISOString()}
                    disabled={isPastDate(day)}
                    className={`planner-day-column ${
                        isToday(day) ? "today" : ""
                    } ${
                        isSameDay(day, selectedDate) ? "selected" : ""
                    }`}
                    onClick={() => {
                        setSelectedDate(day);
                        setView("Day");
                    }}
                >
                    <span className="planner-day-name">
                        {day.toLocaleDateString("en-US", {
                            weekday: "short"
                        })}
                    </span>

                    <span className="planner-day-number">
                        {day.getDate()}
                    </span>

                    <span className="planner-day-month">
                        {day.toLocaleDateString("en-US", {
                            month: "short"
                        })}
                    </span>

                    <div className="planner-day-activity">
                        {(() => {
                            const dayTasks = tasks.filter((task) => {
                                if (!task.dueDate) return false;

                                const taskDate = new Date(
                                    `${task.dueDate}T00:00:00`
                                );

                                return isSameDay(taskDate, day);
                            });

                            return dayTasks.length > 0 ? (
                                <span className="planner-task-count">
                                    {dayTasks.length}{" "}
                                    {dayTasks.length === 1 ? "task" : "tasks"}
                                </span>
                            ) : (
                                <span className="planner-no-tasks">
                                    No tasks
                                </span>
                            );
                        })()}
                    </div>
                </button>
            ))}

        </div>
    </div>
)}


{/* MONTH VIEW */}
{view === "Month" && (
    <div className="planner-month-content">
        <div className="planner-month-grid">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                (day) => (
                    <div className="planner-month-weekday" key={day}>
                        {day}
                    </div>
                )
            )}

            {monthDays.map((day, index) => {
                if (!day) {
                    return (
                        <div
                            key={`empty-${index}`}
                            className="planner-month-empty"
                        />
                    );
                }

                const dayTasks = tasks.filter((task) => {
                    if (!task.dueDate) return false;

                    return task.dueDate ===
                        `${day.getFullYear()}-${String(
                            day.getMonth() + 1
                        ).padStart(2, "0")}-${String(
                            day.getDate()
                        ).padStart(2, "0")}`;
                });

                return (
                    <button
                        key={day.toISOString()}
                        className={`planner-month-day ${
                            isToday(day) ? "today" : ""
                        } ${
                            isSameDay(day, selectedDate) ? "selected" : ""
                        }`}
                        onClick={() => {
                            setSelectedDate(day);
                            setView("Day");
                        }}
                    >
                        <span className="planner-month-day-number">
                            {day.getDate()}
                        </span>

                        {dayTasks.length > 0 && (
                            <span className="planner-month-task-count">
                                {dayTasks.length}{" "}
                                {dayTasks.length === 1 ? "task" : "tasks"}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    </div>
)}


{/* DAY VIEW */}
{view === "Day" && (
    <>
    <div className="planner-day-view">
        <div className="planner-day-view-header">
            <div>
                <h3>
                    {selectedDate.toLocaleDateString("en-US", {
                        weekday: "long",
                        day: "numeric",
                        month: "long"
                    })}
                </h3>

                <p>{selectedDayTasks.length} tasks due</p>
            </div>
        </div>

        <div className="planner-day-task-list">
            {selectedDayTasks.length === 0 ? (
                <div className="planner-empty-day">
                    <ListTodo size={30} />
                    <h3>No tasks due today</h3>
                    <p>
                        Tasks with deadlines on this date will appear here.
                    </p>
                </div>
            ) : (
                selectedDayTasks.map((task) => (
                    <div className="planner-day-task" key={task.id}>
                        <div className="planner-day-task-info">
                            <h4 className={task.completed ? "completed" : ""}>
                                {task.text}
                            </h4>

                            <span>{task.category}</span>
                        </div>

                        <div className="planner-day-task-meta">
                            <span className={`priority-${task.priority?.toLowerCase()}`}>
                                {task.priority}
                            </span>

                            {task.dueTime && (
                                <span>{task.dueTime}</span>
                            )}

                            <span>
                                {task.completed ? "Completed" : "Pending"}
                            </span>
                        </div>
                    </div>
                ))
            )}
        </div>
    </div>

    {/* SCHEDULED SESSIONS */}
<div className="planner-sessions-section">
    <div className="planner-sessions-header">
        <div>
            <h3>Scheduled sessions</h3>
            <p>{selectedDaySessions.length} sessions planned</p>
        </div>
    </div>

    {selectedDaySessions.length === 0 ? (
        <div className="planner-empty-sessions">
            <Clock3 size={28} />
            <h3>No sessions planned</h3>
            <p>Schedule a task to organise your work for this day.</p>
        </div>
    ) : (
        <div className="planner-session-list">
            {[...selectedDaySessions]
                .sort((a, b) =>
                    a.startTime.localeCompare(b.startTime)
                )
                .map((task) => (
                    <div className="planner-session-card" key={task.id}>
                        <div className="planner-session-time">
                            <strong>
                                {task.startTime?.slice(0, 5)}
                            </strong>
                            <span>to</span>
                            <strong>
                                {task.endTime?.slice(0, 5)}
                            </strong>
                        </div>

                        <div className="planner-session-info">
                            <h4 className={task.completed ? "completed" : ""}>
                                {task.text}
                            </h4>

                            <div className="planner-session-meta">
                                <span>{task.category}</span>
                                <span className={`priority-${task.priority?.toLowerCase()}`}>
                                    {task.priority}
                                </span>
                                {task.completed && (
                                    <span>Completed</span>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
        </div>
    )}
</div>
    </>
)}

            </div>

        {/* SCHEDULE ACTIVITY MODAL */}
{showScheduleModal && (
    <div className="planner-modal-overlay">
        <div className="planner-modal">

            <div className="planner-modal-header">
                <div>
                    <h2>Schedule a task</h2>
                    <p>Allocate time to something you need to accomplish.</p>
                </div>

                <button
                    type="button"
                    className="planner-modal-close"
                    onClick={() => setShowScheduleModal(false)}
                >
                    &times;
                </button>
            </div>

            <div className="planner-form-group">
                <label>Select task</label>

                <select
                    value={scheduleForm.taskId}
                    onChange={(e) =>
                        setScheduleForm({
                            ...scheduleForm,
                            taskId: e.target.value
                        })
                    }
                >
                    <option value="">Choose an existing task</option>

                    {tasks.map((task) => (
                        <option key={task.id} value={task.id}>
                            {task.text}
                        </option>
                    ))}
                </select>

                {tasks.length === 0 && (
                    <small>You have no tasks available to schedule.</small>
                )}
            </div>

            <div className="planner-form-group">
                <label>Scheduled date</label>

                <input
                    type="date"
                    value={scheduleForm.scheduledDate}
                    min={new Date().toLocaleDateString("en-CA")}
                    onChange={(e) =>
                        setScheduleForm({
                            ...scheduleForm,
                            scheduledDate: e.target.value
                        })
                    }
                />
            </div>

            <div className="planner-time-fields">
                <div className="planner-form-group">
                    <label>Start time</label>

                    <input
                        type="time"
                        value={scheduleForm.startTime}
                        onChange={(e) =>
                            setScheduleForm({
                                ...scheduleForm,
                                startTime: e.target.value
                            })
                        }
                    />
                </div>

                <div className="planner-form-group">
                    <label>End time</label>

                    <input
                        type="time"
                        value={scheduleForm.endTime}
                        onChange={(e) =>
                            setScheduleForm({
                                ...scheduleForm,
                                endTime: e.target.value
                            })
                        }
                    />
                </div>
            </div>

            {scheduleError && (
                <p className="planner-schedule-error">
                    {scheduleError}
                </p>
            )}

            <div className="planner-modal-actions">
                <button
                    type="button"
                    className="planner-cancel-button"
                    onClick={() => setShowScheduleModal(false)}
                >
                    Cancel
                </button>

             <button
    type="button"
    className="planner-save-button"
    onClick={saveScheduledTask}
    disabled={tasks.length === 0 || scheduleSaving}
>
    {scheduleSaving ? "Scheduling..." : "Schedule task"}
</button>
            </div>

        </div>
    </div>
)}
        </div>
    );
}

export default Planner;


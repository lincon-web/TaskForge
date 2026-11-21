
import { supabase } from "./supabase";

// Get this device's guest credentials
function getGuestCredentials() {
    const guestId = localStorage.getItem("taskforge-guest-id");
    const accessToken = localStorage.getItem("taskforge-guest-token");

    if (!guestId || !accessToken) {
        throw new Error("Guest workspace credentials are missing.");
    }

    return { guestId, accessToken };
}

// Reusable secure request to the guest workspace API
async function guestRequest(action, extra = {}) {
    const credentials = getGuestCredentials();

    const { data, error } = await supabase.functions.invoke(
        "guest-workspace",
        {
            body: {
                action,
                ...credentials,
                ...extra,
            },
        }
    );

    if (error) throw error;

    if (data?.error) {
        throw new Error(data.error);
    }

    return data;
}

// Load this guest's tasks
export async function listGuestTasks() {
    const data = await guestRequest("list");

    return (data.tasks || []).map((task) => ({
        id: String(task.id),
        text: task.title,
        category: task.category,
        priority: task.priority,
        dueDate: task.due_date || "",
        dueTime: task.duetime || "",
        completed: task.completed,
        createdAt: task.created_at,
        scheduledDate: task.scheduled_date || "",
        startTime: task.start_time || "",
        endTime: task.end_time || "",
    }));
}

// Save or update a guest task
export async function saveGuestTask(task) {
    return await guestRequest("save", {
        task: {
            id: String(task.id),
            title: task.text || task.title,
            category: task.category,
            priority: task.priority,
            due_date: task.dueDate || task.due_date || null,
            duetime: task.dueTime || task.duetime || null,
            completed: Boolean(task.completed),
            scheduled_date: task.scheduledDate || task.scheduled_date || null,
            start_time: task.startTime || task.start_time || null,
            end_time: task.endTime || task.end_time || null,
        },
    });
}

// Delete a guest task
export async function deleteGuestTask(taskId) {
    return await guestRequest("delete", {
        taskId: String(taskId),
    });
}


// Load guest notification preferences
export async function getGuestNotificationPreferences() {
    const data = await guestRequest("get_notification_preferences");
    return data.preferences;
}

// Save guest notification preferences
export async function saveGuestNotificationPreferences(taskReminders) {
    const data = await guestRequest("save_notification_preferences", {
        task_reminders: Boolean(taskReminders),
    });

    return data.preferences;
}

// Register a guest device for push notifications
export async function saveGuestPushSubscription(subscription) {
    return await guestRequest("save_push_subscription", {
        subscription,
    });
}

// Remove a guest device push subscription
export async function deleteGuestPushSubscription(endpoint) {
    return await guestRequest("delete_push_subscription", {
        endpoint,
    });
}

// Check whether this guest workspace owns the device subscription
export async function isGuestPushSubscriptionRegistered(endpoint) {
    const data = await guestRequest("check_push_subscription", {
        endpoint,
    });

    return data.registered;
}


// Verify whether the saved guest credentials still work
export async function verifyGuestWorkspace() {
    try {
        await guestRequest("list");
        return true;
    } catch (error) {
        // Invalid or expired credentials: allow a new workspace to be created.
        if (
            error?.context?.status === 401 ||
            /invalid guest workspace|invalid credentials/i.test(
                error?.message || ""
            )
        ) {
            return false;
        }

        // Network or server errors should not destroy saved credentials.
        throw error;
    }
}



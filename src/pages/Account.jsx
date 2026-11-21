
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import {
    getGuestNotificationPreferences,
    saveGuestNotificationPreferences,
    saveGuestPushSubscription,
    deleteGuestPushSubscription,
    isGuestPushSubscriptionRegistered
} from "../lib/guestWorkspace";

import {
    getExistingPushSubscription,
    subscribeToPushNotifications,
    savePushSubscription,
    unsubscribeFromPushNotifications
} from "../lib/notifications";

import {
    UserRound,
    ShieldCheck,
    Bell,
    Share2,
    Copy,
    ExternalLink,
    LockKeyhole,
    Mail,
    Trash2,
    Pencil,
    Check,
    ChevronRight,
    Smartphone,
    AlertTriangle,
    LoaderCircle
} from "lucide-react";
import "./Account.css";

const APP_URL = window.location.origin;

const shareOptions = [
    {
        name: "WhatsApp",
        icon: "https://cdn.simpleicons.org/whatsapp/25D366",
        url: `https://wa.me/?text=${encodeURIComponent(
            `Check out TaskForge, a productivity app for organising your tasks and planning your day: ${APP_URL}`
        )}`
    },
    {
        name: "Facebook",
        icon: "https://cdn.simpleicons.org/facebook/0866FF",
        url: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(APP_URL)}`
    },
    {
        name: "X",
        icon: "https://cdn.simpleicons.org/x/000000",
        url: `https://twitter.com/intent/tweet?text=${encodeURIComponent("Check out TaskForge!")}&url=${encodeURIComponent(APP_URL)}`
    },
    {
        name: "Telegram",
        icon: "https://cdn.simpleicons.org/telegram/26A5E4",
        url: `https://t.me/share/url?url=${encodeURIComponent(APP_URL)}&text=${encodeURIComponent("Check out TaskForge!")}`
    },
    {
        name: "LinkedIn",
        icon: "linkedin",
        url: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(APP_URL)}`
    },
    {
        name: "Email",
        icon: "https://cdn.simpleicons.org/gmail/EA4335",
        url: `mailto:?subject=${encodeURIComponent("Check out TaskForge")}&body=${encodeURIComponent(`I've been using TaskForge to organise tasks and stay productive. Check it out: ${APP_URL}`)}`
    }
];

function Account() {
    const { user, isGuest } = useAuth();

    const [fullName, setFullName] = useState(
        user?.user_metadata?.full_name || ""
    );
    const [editingProfile, setEditingProfile] = useState(false);
    const [savingProfile, setSavingProfile] = useState(false);
    const [profileMessage, setProfileMessage] = useState("");

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPasswordForm, setShowPasswordForm] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);
    const [passwordMessage, setPasswordMessage] = useState("");

    const [notifications, setNotifications] = useState({
        taskReminders: true,
        deadlineAlerts: true,
        plannerReminders: true
    });
    const [enablingPush, setEnablingPush] = useState(false);
    const [pushMessage, setPushMessage] = useState("");
    const [pushEnabled, setPushEnabled] = useState(false);


    const [copied, setCopied] = useState(false);
    const [showMoreSharing, setShowMoreSharing] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

useEffect(() => {
    let cancelled = false;

    const loadPreferences = async () => {
        const defaults = {
            taskReminders: true,
            deadlineAlerts: true,
            plannerReminders: true
        };

        let savedPreferences = defaults;

        // Read existing browser preferences as a fallback.
        try {
            const saved = localStorage.getItem("taskforge-notifications");

            if (saved) {
                savedPreferences = {
                    ...defaults,
                    ...JSON.parse(saved)
                };
            }
        } catch {
            console.error("Could not load local notification preferences.");
        }

   // Guests load their task reminder preference from Supabase.
if (isGuest || !user?.id) {
    try {
        const guestPreferences =
            await getGuestNotificationPreferences();

        savedPreferences = {
            ...defaults,
            taskReminders: guestPreferences.task_reminders
        };
    } catch (error) {
        console.error(
            "Could not load guest notification preferences:",
            error
        );
    }

    if (!cancelled) {
        setNotifications(savedPreferences);

        localStorage.setItem(
            "taskforge-notifications",
            JSON.stringify(savedPreferences)
        );
    }

    return;
}

        // Registered users load preferences from Supabase.
        const { data, error } = await supabase
            .from("notification_preferences")
            .select("*")
            .eq("user_id", user.id)
            .maybeSingle();

        if (error) {
            console.error("Could not load Supabase preferences:", error);

            if (!cancelled) {
                setNotifications(savedPreferences);
            }
            return;
        }

        if (data) {
            savedPreferences = {
                taskReminders: data.task_reminders,
                deadlineAlerts: data.deadline_alerts,
                plannerReminders: data.planner_reminders
            };
        } else {
            // Create the user's initial preferences.
            const { error: insertError } = await supabase
                .from("notification_preferences")
                .upsert({
                    user_id: user.id,
                    task_reminders: savedPreferences.taskReminders,
                    deadline_alerts: savedPreferences.deadlineAlerts,
                    planner_reminders: savedPreferences.plannerReminders,
                    timezone:
                        Intl.DateTimeFormat().resolvedOptions().timeZone ||
                        "Africa/Nairobi"
                });

            if (insertError) {
                console.error("Could not initialize preferences:", insertError);
            }
        }

        if (!cancelled) {
            setNotifications(savedPreferences);

            localStorage.setItem(
                "taskforge-notifications",
                JSON.stringify(savedPreferences)
            );
        }
    };

    loadPreferences();

    return () => {
        cancelled = true;
    };
}, [user?.id, isGuest]);

useEffect(() => {
    let cancelled = false;

    const checkPushSubscription = async () => {
        try {
            const subscription = await getExistingPushSubscription();

            if (!subscription) {
                if (!cancelled) setPushEnabled(false);
                return;
            }

            // Guests must own the subscription in their current workspace.
            if (isGuest) {
                const registered =
                    await isGuestPushSubscriptionRegistered(
                        subscription.endpoint
                    );

                if (!cancelled) {
                    setPushEnabled(registered);
                }

                return;
            }

            // Registered users retain the existing behaviour.
            if (!cancelled) {
                setPushEnabled(
                    "Notification" in window &&
                    Notification.permission === "granted"
                );
            }
        } catch (error) {
            console.error("Could not check push subscription:", error);

            if (!cancelled) setPushEnabled(false);
        }
    };

    checkPushSubscription();

    return () => {
        cancelled = true;
    };
}, [user?.id, isGuest]);

    const email = user?.email || "Guest account";
    const initials = (fullName || email)
        .split(/[\s@._-]+/)
        .filter(Boolean)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    const saveProfile = async () => {
        if (!fullName.trim()) {
            setProfileMessage("Please enter your name.");
            return;
        }

        setSavingProfile(true);
        setProfileMessage("");

        try {
            if (!isGuest) {
                const { error } = await supabase.auth.updateUser({
                    data: { full_name: fullName.trim() }
                });

                if (error) throw error;
            } else {
                localStorage.setItem(
                    "taskforge-guest-name",
                    fullName.trim()
                );
            }

            setProfileMessage("Profile updated successfully.");
            setEditingProfile(false);
        } catch (error) {
            setProfileMessage(error.message || "Could not update profile.");
        } finally {
            setSavingProfile(false);
        }
    };

    const changePassword = async () => {
        setPasswordMessage("");

        if (newPassword.length < 8) {
            setPasswordMessage("Password must contain at least 8 characters.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setPasswordMessage("Passwords do not match.");
            return;
        }

        setSavingPassword(true);

        try {
            const { error } = await supabase.auth.updateUser({
                password: newPassword
            });

            if (error) throw error;

            setPasswordMessage("Password updated successfully.");
            setNewPassword("");
            setConfirmPassword("");
            setShowPasswordForm(false);
        } catch (error) {
            setPasswordMessage(error.message || "Could not update password.");
        } finally {
            setSavingPassword(false);
        }
    };

   const toggleNotification = async (key) => {
    const updated = {
        ...notifications,
        [key]: !notifications[key]
    };

    setNotifications(updated);

    // Keep the existing local backup.
    localStorage.setItem(
        "taskforge-notifications",
        JSON.stringify(updated)
    );

    if (isGuest || !user?.id) {
    if (key === "taskReminders") {
        try {
            await saveGuestNotificationPreferences(updated.taskReminders);
        } catch (error) {
            console.error(
                "Could not save guest notification preferences:",
                error
            );
        }
    }

    return;
}

    const { error } = await supabase
        .from("notification_preferences")
        .upsert({
            user_id: user.id,
            task_reminders: updated.taskReminders,
            deadline_alerts: updated.deadlineAlerts,
            planner_reminders: updated.plannerReminders,
            timezone:
                Intl.DateTimeFormat().resolvedOptions().timeZone ||
                "Africa/Nairobi",
            updated_at: new Date().toISOString()
        });

    if (error) {
        console.error("Could not save notification preferences:", error);
    }
};


const togglePushNotifications = async () => {
    setEnablingPush(true);
    setPushMessage("");

    try {
        if (pushEnabled) {
            if (isGuest) {
                const subscription = await getExistingPushSubscription();

                if (subscription) {
                    await deleteGuestPushSubscription(subscription.endpoint);
                    await subscription.unsubscribe();
                }
            } else {
                await unsubscribeFromPushNotifications();
            }

            setPushEnabled(false);
            setPushMessage("Device notifications have been turned off.");
        } else {
            if (isGuest) {
                const subscription = await subscribeToPushNotifications();

                await saveGuestPushSubscription(subscription);
            } else {
                await savePushSubscription();
            }

            setPushEnabled(true);
            setPushMessage(
                "This device is now subscribed to TaskForge notifications."
            );
        }
    } catch (error) {
        console.error("Push notification error:", error);

        setPushMessage(
            error.message || "Could not update device notifications."
        );
    } finally {
        setEnablingPush(false);
    }
};


    const copyAppLink = async () => {
        try {
            await navigator.clipboard.writeText(APP_URL);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    };

    const nativeShare = async () => {
        const shareData = {
            title: "TaskForge",
            text: "Organise your tasks and stay productive with TaskForge.",
            url: APP_URL
        };

        if (navigator.share) {
            try {
                await navigator.share(shareData);
            } catch (error) {
                if (error.name !== "AbortError") {
                    console.error("Sharing failed:", error);
                }
            }
        } else {
            copyAppLink();
        }
    };

    const visibleShareOptions = showMoreSharing
        ? shareOptions
        : shareOptions.slice(0, 4);

    return (
        <div className="account-page">

            {/* PERSONAL PROFILE */}
            <section className="account-section">
                <div className="account-section-heading">
                    <div className="account-heading-icon">
                        <UserRound size={20} />
                    </div>
                    <div>
                        <h2>Personal Profile</h2>
                        <p>Manage your personal account information.</p>
                    </div>
                </div>

                <div className="account-profile-card">
                    <div className="account-profile-top">
                        <div className="account-avatar">
                            {initials || "TF"}
                        </div>

                        <div className="account-profile-details">
                            <h3>{fullName || "Your Name"}</h3>
                            <p>{email}</p>
                            <span className="account-type-badge">
                                {isGuest ? "Guest Workspace" : "Personal Account"}
                            </span>
                        </div>

                        <button
                            className="account-secondary-button"
                            onClick={() => {
                                setEditingProfile(!editingProfile);
                                setProfileMessage("");
                            }}
                        >
                            <Pencil size={15} />
                            {editingProfile ? "Cancel" : "Edit Profile"}
                        </button>
                    </div>

                    {editingProfile && (
                        <div className="account-edit-form">
                            <label>Full Name</label>
                            <input
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="Enter your full name"
                            />

                            <button
                                className="account-primary-button"
                                onClick={saveProfile}
                                disabled={savingProfile}
                            >
                                {savingProfile ? "Saving..." : "Save Changes"}
                            </button>
                        </div>
                    )}

                    {profileMessage && (
                        <p className="account-feedback">{profileMessage}</p>
                    )}
                </div>
            </section>

            {/* SECURITY */}
            <section className="account-section">
                <div className="account-section-heading">
                    <div className="account-heading-icon">
                        <ShieldCheck size={20} />
                    </div>
                    <div>
                        <h2>Security & Privacy</h2>
                        <p>Keep your account and information secure.</p>
                    </div>
                </div>

                <div className="account-settings-card">
                    <div className="account-setting-row">
                        <div className="account-setting-icon">
                            <Mail size={18} />
                        </div>
                        <div className="account-setting-content">
                            <strong>Email Address</strong>
                            <span>{email}</span>
                        </div>
                        <span className="account-status-label">
                            {isGuest ? "Guest" : "Registered"}
                        </span>
                    </div>

                    <div className="account-setting-row">
                        <div className="account-setting-icon">
                            <LockKeyhole size={18} />
                        </div>
                        <div className="account-setting-content">
                            <strong>Password</strong>
                            <span>Manage your account password</span>
                        </div>
                        <button
                            className="account-text-button"
                            onClick={() => {
                                setShowPasswordForm(!showPasswordForm);
                                setPasswordMessage("");
                            }}
                            disabled={isGuest}
                        >
                            {isGuest ? "Unavailable" : "Change"}
                        </button>
                    </div>

                    {showPasswordForm && (
                        <div className="account-edit-form">
                            <label>New Password</label>
                            <input
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="Enter new password"
                            />

                            <label>Confirm New Password</label>
                            <input
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="Confirm new password"
                            />

                            <button
                                className="account-primary-button"
                                onClick={changePassword}
                                disabled={savingPassword}
                            >
                                {savingPassword ? "Updating..." : "Update Password"}
                            </button>
                        </div>
                    )}

                    {passwordMessage && (
                        <p className="account-feedback">{passwordMessage}</p>
                    )}
                </div>
            </section>

      
{/* NOTIFICATIONS */}
<section className="account-section">
    <div className="account-section-heading">
        <div className="account-heading-icon">
            <Bell size={20} />
        </div>
        <div>
            <h2>Notifications</h2>
            <p>Choose the reminders you want to receive.</p>
        </div>
    </div>

    <div className="account-settings-card">

        {/* DEVICE PUSH NOTIFICATIONS */}
        <div className="account-setting-row">
            <div className="account-setting-icon">
                <Smartphone size={18} />
            </div>

            <div className="account-setting-content">
                <strong>Device Notifications</strong>
                <span>
                    Receive notifications even when TaskForge is not open.
                </span>
            </div>

          <button
    className={`account-toggle ${pushEnabled ? "active" : ""}`}
    onClick={togglePushNotifications}
    disabled={enablingPush}
    aria-label="Toggle device notifications"
    aria-pressed={pushEnabled}
>
    <span />
</button>
</div>

        {pushMessage && (
            <p className="account-feedback">{pushMessage}</p>
        )}

        <div className="account-setting-divider" />

        {/* EXISTING NOTIFICATION PREFERENCES */}
        {[
            {
                key: "taskReminders",
                title: "Task Reminders",
                description: "Stay informed about your upcoming tasks."
            },
            {
                key: "deadlineAlerts",
                title: "Deadline Alerts",
                description: "Get notified about approaching deadlines."
            },
            {
                key: "plannerReminders",
                title: "Planner Reminders",
                description: "Keep track of your scheduled work sessions."
            }
        ].map((item) => (
            <div className="account-setting-row" key={item.key}>
                <div className="account-setting-content">
                    <strong>{item.title}</strong>
                    <span>{item.description}</span>
                </div>

                <button
                    className={`account-toggle ${
                        notifications[item.key] ? "active" : ""
                    }`}
                    onClick={() => toggleNotification(item.key)}
                    aria-label={`Toggle ${item.title}`}
                    aria-pressed={notifications[item.key]}
                >
                    <span />
                </button>
            </div>
        ))}
    </div>
</section>


            {/* SHARE TASKFORGE */}
            <section className="account-section">
                <div className="account-section-heading">
                    <div className="account-heading-icon">
                        <Share2 size={20} />
                    </div>
                    <div>
                        <h2>Share TaskForge</h2>
                        <p>Help others organise their productivity.</p>
                    </div>
                </div>

                <div className="account-share-card">
                    <div className="account-share-top">
                        <div>
                            <strong>Spread the word</strong>
                            <p>Invite friends to discover TaskForge.</p>
                        </div>

                        <button
                            className="account-primary-button"
                            onClick={nativeShare}
                        >
                            <Share2 size={16} />
                            Share App
                        </button>
                    </div>

                    <div className="account-social-grid">
                        {visibleShareOptions.map((option) => (
                            <a
                                className="account-social-option"
                                href={option.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                key={option.name}
                            >
                               {option.name === "LinkedIn" ? (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width="23"
        height="23"
        fill="#0A66C2"
        aria-hidden="true"
    >
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.35V9h3.414v1.561h.049c.476-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM3.555 9h3.564v11.452H3.555V9zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z" />
    </svg>
) : (
    <img
        src={option.icon}
        alt=""
        width="23"
        height="23"
    />
)}
                                <span>{option.name}</span>
                                <ExternalLink size={13} />
                            </a>
                        ))}
                    </div>

                    <button
                        className="account-more-button"
                        onClick={() => setShowMoreSharing(!showMoreSharing)}
                    >
                        {showMoreSharing ? "Show less" : "More sharing options"}
                        <ChevronRight
                            size={16}
                            className={showMoreSharing ? "rotated" : ""}
                        />
                    </button>

                    <div className="account-copy-link">
                        <div>
                            <span>App link</span>
                            <strong>{APP_URL}</strong>
                        </div>

                        <button
                            className="account-copy-button"
                            onClick={copyAppLink}
                        >
                            {copied ? <Check size={17} /> : <Copy size={17} />}
                            {copied ? "Copied" : "Copy Link"}
                        </button>
                    </div>
                </div>
            </section>

            {/* DANGER ZONE */}
            <section className="account-section account-danger-section">
                <div className="account-section-heading">
                    <div className="account-heading-icon danger">
                        <AlertTriangle size={20} />
                    </div>
                    <div>
                        <h2>Danger Zone</h2>
                        <p>Actions here can permanently affect your account.</p>
                    </div>
                </div>

                <div className="account-danger-card">
                    <div className="account-danger-info">
                        <div className="account-danger-icon">
                            <Trash2 size={20} />
                        </div>
                        <div>
                            <strong>Delete Account</strong>
                            <p>
                                Permanently delete your account and associated
                                workspace data. This action cannot be undone.
                            </p>
                        </div>
                    </div>

                    <button
                        className="account-delete-button"
                        onClick={() => setShowDeleteConfirm(true)}
                    >
                        Delete Account
                    </button>
                </div>
            </section>

            {/* DELETE CONFIRMATION */}
            {showDeleteConfirm && (
                <div className="account-modal-backdrop">
                    <div className="account-delete-modal">
                        <div className="account-delete-modal-icon">
                            <AlertTriangle size={25} />
                        </div>

                        <h3>Delete your account?</h3>
                        <p>
                            This action is permanent. Your account and associated
                            data may be permanently lost.
                        </p>

                        <div className="account-modal-actions">
                            <button
                                className="account-secondary-button"
                                onClick={() => setShowDeleteConfirm(false)}
                            >
                                Cancel
                            </button>

                            <button
                                className="account-delete-button"
                                disabled
                                title="Account deletion will be connected to the secure backend next."
                            >
                                Delete Account
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Account;

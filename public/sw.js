
const CACHE_NAME = "taskforge-push-v1";

// Install service worker
self.addEventListener("install", () => {
    self.skipWaiting();
});

// Activate service worker
self.addEventListener("activate", (event) => {
    event.waitUntil(self.clients.claim());
});

// Receive push notifications from the server
self.addEventListener("push", (event) => {
    let data = {};

    try {
        data = event.data ? event.data.json() : {};
    } catch {
        data = {
            title: "TaskForge",
            body: event.data?.text() || "You have a new notification.",
        };
    }

    const title = data.title || "TaskForge";

    const options = {
        body: data.body || "You have a new notification.",
        icon: "/taskforge-icon-192.png",
        badge: "/taskforge-badge-72.png",
        tag: data.tag || "taskforge-notification",
        data: {
            url: data.url || "/",
            notificationId: data.notificationId || null,
        },
        renotify: false,
    };

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

// Handle notification clicks
self.addEventListener("notificationclick", (event) => {
    event.notification.close();

    const targetUrl = new URL(
        event.notification.data?.url || "/",
        self.location.origin
    ).href;

    event.waitUntil(
        self.clients.matchAll({
            type: "window",
            includeUncontrolled: true,
        }).then((clients) => {
            for (const client of clients) {
                if (client.url.startsWith(self.location.origin)) {
                    return client.navigate(targetUrl).then(() => client.focus());
                }
            }

            return self.clients.openWindow(targetUrl);
        })
    );
});

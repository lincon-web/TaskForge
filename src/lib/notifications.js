import { supabase } from "./supabase";

export async function getNotificationPermission() {
    if (!("Notification" in window)) {
        throw new Error("This browser does not support notifications.");
    }

    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        throw new Error("Push notifications are not supported in this browser.");
    }

    if (Notification.permission === "granted") {
        return "granted";
    }

    if (Notification.permission === "denied") {
        throw new Error(
            "Notifications are blocked. Enable them in your browser settings."
        );
    }

    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
        throw new Error("Notification permission was not granted.");
    }

    return permission;
}

export async function getServiceWorkerRegistration() {
    if (!("serviceWorker" in navigator)) {
        throw new Error("Service workers are not supported.");
    }

    return await navigator.serviceWorker.ready;
}

export async function getExistingPushSubscription() {
    const registration = await getServiceWorkerRegistration();

    return await registration.pushManager.getSubscription();
}

function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);

    const base64 = (base64String + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    const rawData = window.atob(base64);

    return Uint8Array.from(rawData, (character) =>
        character.charCodeAt(0)
    );
}

export async function subscribeToPushNotifications() {
    await getNotificationPermission();

    const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;

    if (!publicKey) {
        throw new Error("VAPID public key is missing from your .env file.");
    }

    const applicationServerKey = urlBase64ToUint8Array(publicKey);

    console.log("Push diagnostics:", {
        publicKeyPresent: !!publicKey,
        publicKeyLength: publicKey.length,
        decodedKeyLength: applicationServerKey.length,
        validUncompressedKey:
            applicationServerKey.length === 65 &&
            applicationServerKey[0] === 4,
    });

    if (
        applicationServerKey.length !== 65 ||
        applicationServerKey[0] !== 4
    ) {
        throw new Error("Invalid VAPID public key format.");
    }

    const registration = await getServiceWorkerRegistration();

    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
        try {
            subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey,
            });
        } catch (error) {
            console.error("Browser push registration failed:", error);
            throw error;
        }
    }

    return subscription.toJSON();
}

export async function savePushSubscription() {
    const subscription = await subscribeToPushNotifications();

    const {
        data: { user },
        error: userError,
    } = await supabase.auth.getUser();

    if (userError) throw userError;

    if (!user) {
        throw new Error("Please sign in to enable push notifications.");
    }

    const subscriptionData = {
        user_id: user.id,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        device_label: navigator.userAgent,
        timezone:
            Intl.DateTimeFormat().resolvedOptions().timeZone ||
            "Africa/Nairobi",
        last_seen_at: new Date().toISOString(),
    };

   const { error } = await supabase
    .from("push_subscriptions")
    .upsert(subscriptionData, {
        onConflict: "endpoint",
       
    });

    if (error) throw error;

    return subscriptionData;
}

export async function unsubscribeFromPushNotifications() {
    const registration = await getServiceWorkerRegistration();

    const subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
        return;
    }

    const endpoint = subscription.endpoint;

    // Unsubscribe this browser/device.
    const unsubscribed = await subscription.unsubscribe();

    if (!unsubscribed) {
        throw new Error("Could not unsubscribe this device.");
    }

    // Remove this device's subscription from Supabase.
    const { error } = await supabase
        .from("push_subscriptions")
        .delete()
        .eq("endpoint", endpoint);

    if (error) {
        throw error;
    }
}

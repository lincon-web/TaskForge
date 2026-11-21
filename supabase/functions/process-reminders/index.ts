
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import * as webpush from "@negrel/webpush";

function jsonResponse(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

function decodeBase64Url(value: string): Uint8Array {
    const normalized = value
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    const padded =
        normalized + "=".repeat((4 - (normalized.length % 4)) % 4);

    const binary = atob(padded);

    return Uint8Array.from(binary, (character) =>
        character.charCodeAt(0)
    );
}

function encodeBase64Url(bytes: Uint8Array): string {
    let binary = "";

    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }

    return btoa(binary)
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/g, "");
}

async function createVapidKeyPair() {
    const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
    const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");

    if (!publicKey || !privateKey) {
        throw new Error("VAPID keys are not configured.");
    }

    const publicBytes = decodeBase64Url(publicKey);
    const privateBytes = decodeBase64Url(privateKey);

    if (publicBytes.length !== 65 || publicBytes[0] !== 4) {
        throw new Error("Invalid VAPID public key format.");
    }

    if (privateBytes.length !== 32) {
        throw new Error("Invalid VAPID private key format.");
    }

    const x = encodeBase64Url(publicBytes.slice(1, 33));
    const y = encodeBase64Url(publicBytes.slice(33, 65));
    const d = encodeBase64Url(privateBytes);

    const vapidKeys = await webpush.importVapidKeys({
        publicKey: {
            kty: "EC",
            crv: "P-256",
            x,
            y,
            ext: true,
            key_ops: ["verify"],
        },
        privateKey: {
            kty: "EC",
            crv: "P-256",
            x,
            y,
            d,
            ext: true,
            key_ops: ["sign"],
        },
    });

    const challenge = new TextEncoder().encode(
        "TaskForge VAPID key verification"
    );

    const signature = await crypto.subtle.sign(
        { name: "ECDSA", hash: "SHA-256" },
        vapidKeys.privateKey,
        challenge
    );

    const matches = await crypto.subtle.verify(
        { name: "ECDSA", hash: "SHA-256" },
        vapidKeys.publicKey,
        signature,
        challenge
    );

    if (!matches || encodeBase64Url(publicBytes) !== publicKey) {
        throw new Error("VAPID key verification failed.");
    }

    return vapidKeys;
}

export default {
    fetch: withSupabase(
        { auth: "secret:taskforge_cron" },
        async (req, ctx) => {
            if (req.method !== "POST") {
                return jsonResponse(
                    { error: "Method not allowed." },
                    405
                );
            }

            try {
                // Atomically claim reminders that are due.
                const { data: reminders, error: claimError } =
                    await ctx.supabaseAdmin.rpc(
                        "claim_due_task_reminders"
                    );

                if (claimError) {
                    throw claimError;
                }

                if (!reminders || reminders.length === 0) {
                    return jsonResponse({
                        success: true,
                        processed: 0,
                        message: "No reminders are due.",
                    });
                }

                const vapidKeys = await createVapidKeyPair();

                const applicationServer =
                    await webpush.ApplicationServer.new({
                        contactInformation: "mailto:lussacvito@gmail.com",
                        vapidKeys,
                    });

                let processed = 0;
                let sent = 0;
                let failed = 0;

                for (const reminder of reminders) {
    processed++;

    // Identify whether this reminder belongs to a registered user or guest.
    const ownerColumn = reminder.user_id ? "user_id" : "guest_id";
    const ownerId = reminder.user_id ?? reminder.guest_id;

    if (!ownerId) {
        console.error("Reminder has no valid owner:", reminder);
        failed++;
        continue;
    }

    try {
                        const { data: subscriptions, error: subscriptionError } =
                            await ctx.supabaseAdmin
                                .from("push_subscriptions")
                                .select("id, endpoint, p256dh, auth")
                                .eq(ownerColumn, ownerId);

                        if (subscriptionError) {
                            throw subscriptionError;
                        }

                        if (!subscriptions || subscriptions.length === 0) {
                            throw new Error("No registered or guest devices found.");
                        }

                        let deviceSent = 0;
                        const errors: string[] = [];

                        for (const subscription of subscriptions) {
                            try {
                                const subscriber = applicationServer.subscribe({
                                    endpoint: subscription.endpoint,
                                    keys: {
                                        p256dh: subscription.p256dh,
                                        auth: subscription.auth,
                                    },
                                });

                                await subscriber.pushTextMessage(
                                    JSON.stringify({
                                        title: "TaskForge Reminder",
                                        body: `"${reminder.task_title}" is due in 15 minutes.`,
                                        url: "/?page=tasks",
                                        tag: `task-reminder-${reminder.task_id}`,
                                    }),
                                    {
                                        ttl: 3600,
                                        urgency: webpush.Urgency.High,
                                    }
                                );

                                deviceSent++;
                            } catch (error) {
                                const isGone =
                                    error instanceof webpush.PushMessageError &&
                                    error.isGone();

                                if (isGone) {
                                    const { error: deleteError } =
                                        await ctx.supabaseAdmin
                                            .from("push_subscriptions")
                                            .delete()
                                            .eq("id", subscription.id);

                                    if (deleteError) {
                                        console.error(deleteError);
                                    }
                                } else {
                                    console.error("Push delivery failed:", error);
                                    errors.push(String(error));
                                }
                            }
                        }

                        if (deviceSent === 0) {
                            throw new Error(
                                errors.join("; ") || "No device accepted the notification."
                            );
                        }

                        const { error: logError } =
                            await ctx.supabaseAdmin
                                .from("notification_logs")
                                .update({
                                    status: "sent",
                                   sent_at: new Date().toISOString(),
                                    error_message: errors.length
                                        ? errors.join("; ").slice(0, 1000)
                                        : null,
                                })
                               .eq("task_id", reminder.task_id)
                               .eq("notification_type", "task_reminder")
                               .eq("reminder_at", reminder.reminder_at)
                               .eq(ownerColumn, ownerId);

                        if (logError) throw logError;

                        sent++;
                    } catch (error) {
                        console.error(
                            `Reminder failed for task ${reminder.task_id}:`,
                            error
                        );

                        const { error: logError } =
                            await ctx.supabaseAdmin
                                .from("notification_logs")
                                .update({
                                    status: "failed",
                                    error_message: String(error).slice(0, 1000),
                                })
                                .eq("task_id", reminder.task_id)
                                .eq("notification_type", "task_reminder")
                                .eq("reminder_at", reminder.reminder_at)
                                .eq(ownerColumn, ownerId);

                        if (logError) {
                            console.error("Could not update reminder log:", logError);
                        }

                        failed++;
                    }
                }

                return jsonResponse({
                    success: true,
                    processed,
                    sent,
                    failed,
                    message: "Reminder processing completed.",
                });
            } catch (error) {
                console.error("Reminder processor error:", error);

                return jsonResponse(
                    { error: "Could not process task reminders." },
                    500
                );
            }
        }
    ),
};


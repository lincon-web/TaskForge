
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import * as webpush from "@negrel/webpush";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
        },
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

// Convert the existing web-push VAPID keys into JWK format.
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

    // Confirm that the private and public keys belong together.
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

    if (!matches) {
        throw new Error("VAPID key pair does not match.");
    }

    if (encodeBase64Url(publicBytes) !== publicKey) {
        throw new Error("VAPID public key format mismatch.");
    }

    return vapidKeys;
}

export default {
    fetch: withSupabase(
        { auth: "none" },
        async (req, ctx) => {
            if (req.method === "OPTIONS") {
                return new Response(null, {
                    status: 204,
                    headers: corsHeaders,
                });
            }

            if (req.method !== "POST") {
                return jsonResponse(
                    { error: "Method not allowed." },
                    405
                );
            }

            try {
                // Require an authenticated registered user.
                const authorization = req.headers.get("Authorization");

                if (!authorization?.startsWith("Bearer ")) {
                    return jsonResponse(
                        { error: "Authentication required." },
                        401
                    );
                }

                const accessToken = authorization.slice(7);

                const {
                    data: authData,
                    error: authError,
                } = await ctx.supabaseAdmin.auth.getUser(accessToken);

                if (authError || !authData?.user) {
                    return jsonResponse(
                        { error: "Invalid authentication session." },
                        401
                    );
                }

                const userId = authData.user.id;

                const body = await req.json();

                const title =
                    typeof body.title === "string"
                        ? body.title.trim().slice(0, 80)
                        : "TaskForge test notification";

                const message =
                    typeof body.body === "string"
                        ? body.body.trim().slice(0, 240)
                        : "Your push notification system is working!";

                if (!title || !message) {
                    return jsonResponse(
                        { error: "Notification title and message are required." },
                        400
                    );
                }

                // Retrieve only this user's registered devices.
                const {
                    data: subscriptions,
                    error: subscriptionError,
                } = await ctx.supabaseAdmin
                    .from("push_subscriptions")
                    .select("id, endpoint, p256dh, auth")
                    .eq("user_id", userId);

                if (subscriptionError) {
                    console.error(subscriptionError);

                    return jsonResponse(
                        { error: "Could not retrieve device subscriptions." },
                        500
                    );
                }

                if (!subscriptions || subscriptions.length === 0) {
                    return jsonResponse({
                        success: true,
                        sent: 0,
                        failed: 0,
                        message: "No registered devices found.",
                    });
                }

                const vapidKeys = await createVapidKeyPair();

                const applicationServer =
                    await webpush.ApplicationServer.new({
                        contactInformation: "mailto:lussacvito@gmail.com",
                        vapidKeys,
                    });

                let sent = 0;
                let failed = 0;
                let removed = 0;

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
                                title,
                                body: message,
                                url: "/",
                                tag: "taskforge-test",
                            }),
                            {
                                ttl: 60,
                                urgency: webpush.Urgency.High,
                            }
                        );

                        sent++;
                    } catch (error) {
                        const isGone =
                            error instanceof webpush.PushMessageError &&
                            error.isGone();

                        if (isGone) {
                            const { error: deleteError } =
                                await ctx.supabaseAdmin
                                    .from("push_subscriptions")
                                    .delete()
                                    .eq("id", subscription.id)
                                    .eq("user_id", userId);

                            if (deleteError) {
                                console.error(deleteError);
                            } else {
                                removed++;
                            }
                        } else {
                            console.error(
                                "Push delivery failed:",
                                error
                            );

                            failed++;
                        }
                    }
                }

                return jsonResponse({
                    success: true,
                    sent,
                    failed,
                    removed,
                    message: "Push delivery attempt completed.",
                });

            } catch (error) {
                console.error("Send push error:", error);

                return jsonResponse(
                    { error: "Could not send push notifications." },
                    500
                );
            }
        }
    ),
};

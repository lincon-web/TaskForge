
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const allowedOrigins = [
    "http://localhost:5173",
    "http://192.168.100.22:5173",
    "https://taskforgeworkspace.vercel.app",
];

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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

function generateGuestToken() {
    const bytes = crypto.getRandomValues(new Uint8Array(32));

    return Array.from(bytes)
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}

async function hashToken(token: string) {
    const encoded = new TextEncoder().encode(token);
    const digest = await crypto.subtle.digest("SHA-256", encoded);

    return Array.from(new Uint8Array(digest))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}


async function verifyTurnstile(token: string) {
    const secret = Deno.env.get("TURNSTILE_SECRET_KEY");

    if (!secret) {
        throw new Error("Turnstile secret is not configured.");
    }

    const formData = new FormData();
    formData.append("secret", secret);
    formData.append("response", token);

    const response = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
            method: "POST",
            body: formData,
        }
    );

    if (!response.ok) return false;

    const result = await response.json();

console.log("Turnstile verification result:", {
    success: result.success,
    hostname: result.hostname,
    errorCodes: result["error-codes"],
});

const allowedHostnames = [
    "taskforgeworkspace.vercel.app",
    "localhost",
];

return (
    result.success === true &&
    allowedHostnames.includes(result.hostname)
);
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

       const origin = req.headers.get("origin");

if (origin && !allowedOrigins.includes(origin)) {
    return jsonResponse(
        { error: "Origin not allowed." },
        403
    );
}

            try {
                const body = await req.json();

                // CREATE GUEST WORKSPACE
                if (body.action === "create") {
                    if (
                        typeof body.turnstileToken !== "string" ||
                        !body.turnstileToken.trim()
                    ) {
                        return jsonResponse(
                            { error: "Complete security verification." },
                            400
                        );
                    }

                    const verified = await verifyTurnstile(
                        body.turnstileToken
                    );

                    if (!verified) {
                        return jsonResponse(
                            { error: "Security verification failed." },
                            403
                        );
                    }

                    const accessToken = generateGuestToken();
const tokenHash = await hashToken(accessToken);

// Get and validate the timezone sent by the browser.
const requestedTimezone =
    typeof body.timezone === "string" && body.timezone.trim()
        ? body.timezone.trim()
        : "Africa/Nairobi";

let guestTimezone = "Africa/Nairobi";

try {
    new Intl.DateTimeFormat("en-US", {
        timeZone: requestedTimezone,
    });

    guestTimezone = requestedTimezone;
} catch {
    guestTimezone = "Africa/Nairobi";
}

                    const { data, error } = await ctx.supabaseAdmin
                        .from("guest_workspaces")
                       .insert({
    access_token_hash: tokenHash,
    timezone: guestTimezone,
})
                        .select("id")
                        .single();

                    if (error) {
                        console.error(error);
                        return jsonResponse(
                            { error: "Could not create guest workspace." },
                            500
                        );
                    }

                    return jsonResponse({
                        guestId: data.id,
                        accessToken,
                    });
                }

                // VERIFY EXISTING GUEST
                if (
                    typeof body.guestId !== "string" ||
                    typeof body.accessToken !== "string"
                ) {
                    return jsonResponse(
                        { error: "Guest credentials are missing." },
                        401
                    );
                }

                const tokenHash = await hashToken(body.accessToken);

              const { data: workspace, error: workspaceError } =
              await ctx.supabaseAdmin
              .from("guest_workspaces")
              .select("id, timezone")
              .eq("id", body.guestId)
               .eq("access_token_hash", tokenHash)
              .single();

                if (workspaceError || !workspace) {
                    return jsonResponse(
                        { error: "Invalid guest credentials." },
                        401
                    );
                }

                // UPDATE LAST SEEN
                await ctx.supabaseAdmin
                    .from("guest_workspaces")
                    .update({ last_seen_at: new Date().toISOString() })
                    .eq("id", workspace.id);

// CHECK GUEST PUSH SUBSCRIPTION OWNERSHIP
if (body.action === "check_push_subscription") {
    if (typeof body.endpoint !== "string" || !body.endpoint.trim()) {
        return jsonResponse(
            { error: "Subscription endpoint is required." },
            400
        );
    }

    const { data, error } = await ctx.supabaseAdmin
        .from("push_subscriptions")
        .select("id")
        .eq("guest_id", workspace.id)
        .eq("endpoint", body.endpoint)
        .maybeSingle();

    if (error) throw error;

    return jsonResponse({
        registered: Boolean(data),
    });
}

                // GET GUEST NOTIFICATION PREFERENCES
                if (body.action === "get_notification_preferences") {
                    const { data, error } = await ctx.supabaseAdmin
                        .from("guest_notification_preferences")
                        .upsert({
                            guest_id: workspace.id,
                            timezone: workspace.timezone || "Africa/Nairobi",
                        }, {
                            onConflict: "guest_id",
                            ignoreDuplicates: true,
                        })
                        .select()
                        .maybeSingle();

                    if (error) throw error;

                    if (data) {
                        return jsonResponse({ preferences: data });
                    }

                    const { data: preferences, error: fetchError } =
                        await ctx.supabaseAdmin
                            .from("guest_notification_preferences")
                            .select("*")
                            .eq("guest_id", workspace.id)
                            .single();

                    if (fetchError) throw fetchError;

                    return jsonResponse({ preferences });
                }

                // SAVE GUEST NOTIFICATION PREFERENCES
                if (body.action === "save_notification_preferences") {
                    if (typeof body.task_reminders !== "boolean") {
                        return jsonResponse(
                            { error: "Invalid notification preference." },
                            400
                        );
                    }

                    const { data, error } = await ctx.supabaseAdmin
                        .from("guest_notification_preferences")
                        .upsert({
                            guest_id: workspace.id,
                            task_reminders: body.task_reminders,
                            timezone: workspace.timezone || "Africa/Nairobi",
                            updated_at: new Date().toISOString(),
                        }, {
                            onConflict: "guest_id",
                        })
                        .select()
                        .single();

                    if (error) throw error;

                    return jsonResponse({ preferences: data });
                }

               
// SAVE GUEST PUSH SUBSCRIPTION
if (body.action === "save_push_subscription") {
    const subscription = body.subscription;

    const p256dh =
        subscription?.keys?.p256dh ?? subscription?.p256dh;

    const auth =
        subscription?.keys?.auth ?? subscription?.auth;

    if (
        !subscription ||
        typeof subscription.endpoint !== "string" ||
        typeof p256dh !== "string" ||
        typeof auth !== "string"
    ) {
        return jsonResponse(
            { error: "Invalid push subscription." },
            400
        );
    }

    const { error } = await ctx.supabaseAdmin
        .from("push_subscriptions")
        .upsert({
            guest_id: workspace.id,
            user_id: null,
            endpoint: subscription.endpoint,
            p256dh,
            auth,
            timezone: workspace.timezone || "Africa/Nairobi",
            last_seen_at: new Date().toISOString(),
        }, {
            onConflict: "endpoint",
            ignoreDuplicates: true,
        });

    if (error) throw error;

    return jsonResponse({ success: true });
}


                // DELETE GUEST PUSH SUBSCRIPTION
                if (body.action === "delete_push_subscription") {
                    if (typeof body.endpoint !== "string") {
                        return jsonResponse(
                            { error: "Subscription endpoint is required." },
                            400
                        );
                    }

                    const { error } = await ctx.supabaseAdmin
                        .from("push_subscriptions")
                        .delete()
                        .eq("guest_id", workspace.id)
                        .eq("endpoint", body.endpoint);

                    if (error) throw error;

                    return jsonResponse({ success: true });
                }


                // LIST GUEST TASKS
                if (body.action === "list") {
                    const { data, error } = await ctx.supabaseAdmin
                        .from("guest_tasks")
                        .select("*")
                        .eq("guest_id", workspace.id)
                        .order("created_at", { ascending: false });

                    if (error) throw error;

                    return jsonResponse({ tasks: data || [] });
                }

                // SAVE GUEST TASK
                if (body.action === "save") {
                    const task = body.task;

                    if (
                        !task ||
                        typeof task.id !== "string" ||
                        typeof task.title !== "string" ||
                        !task.title.trim()
                    ) {
                        return jsonResponse(
                            { error: "Invalid task data." },
                            400
                        );
                    }

                    const { data, error } = await ctx.supabaseAdmin
                        .from("guest_tasks")
                        .upsert({
                            id: task.id,
                            guest_id: workspace.id,
                            title: task.title.trim(),
                            category: task.category || "Personal",
                            priority: task.priority || "Medium",
                            due_date: task.due_date || null,
                            duetime: task.duetime || null,
                            completed: Boolean(task.completed),
                            scheduled_date: task.scheduled_date || null,
                            start_time: task.start_time || null,
                            end_time: task.end_time || null,
                        }, {
                            onConflict: "guest_id,id",
                        })
                        .select()
                        .single();

                    if (error) throw error;

                    return jsonResponse({ task: data });
                }

                // DELETE GUEST TASK
                if (body.action === "delete") {
                    if (typeof body.taskId !== "string") {
                        return jsonResponse(
                            { error: "Task ID is required." },
                            400
                        );
                    }

                    const { error } = await ctx.supabaseAdmin
                        .from("guest_tasks")
                        .delete()
                        .eq("guest_id", workspace.id)
                        .eq("id", body.taskId);

                    if (error) throw error;

                    return jsonResponse({ success: true });
                }

                return jsonResponse(
                    { error: "Invalid action." },
                    400
                );

            } catch (error) {
                console.error("Guest workspace error:", error);

                return jsonResponse(
                    { error: "An unexpected error occurred." },
                    500
                );
            }
        }
    ),
};


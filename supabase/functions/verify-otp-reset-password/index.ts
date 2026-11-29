import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { createHash, timingSafeEqual } from "node:crypto";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;

const hashOTP = (email: string, otp: string): string =>
  createHash("sha256").update(`${email}:${otp}`, "utf8").digest("hex");

const matchesHash = (providedHex: string, storedHex: string): boolean => {
  const a = new TextEncoder().encode(providedHex);
  const b = new TextEncoder().encode(storedHex);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const otp = typeof body?.otp === "string" ? body.otp.trim() : "";
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";

    if (!email || !/^\d{6}$/.test(otp) || !newPassword) {
      return new Response(
        JSON.stringify({ error: "Valid email, 6-digit OTP, and new password are required" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      return new Response(
        JSON.stringify({ error: "Password must be between 6 and 128 characters" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Enforce per-email verification rate limit (prevents brute-forcing 6-digit OTPs)
    const windowStart = new Date(Date.now() - WINDOW_MS).toISOString();
    const { count: recentFails } = await supabase
      .from("password_reset_rate_limits")
      .select("id", { count: "exact", head: true })
      .eq("email", email)
      .eq("action", "verify_fail")
      .gte("created_at", windowStart);

    if ((recentFails ?? 0) >= MAX_FAILED_ATTEMPTS) {
      return new Response(
        JSON.stringify({ error: "Too many failed attempts. Please wait 15 minutes and request a new code." }),
        { status: 429, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Fetch latest unused, unexpired OTP token for this email
    const { data: tokenData } = await supabase
      .from("password_reset_tokens")
      .select("*")
      .eq("email", email)
      .eq("used", false)
      .gte("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const recordFailure = async () => {
      await supabase.from("password_reset_rate_limits").insert({
        email,
        action: "verify_fail",
      });
    };

    if (!tokenData || (tokenData.failed_attempts ?? 0) >= MAX_FAILED_ATTEMPTS) {
      await recordFailure();
      return new Response(
        JSON.stringify({ error: "Invalid or expired OTP code" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const expectedHash = hashOTP(email, otp);
    const isValid = matchesHash(expectedHash, String(tokenData.otp_code || ""));

    if (!isValid) {
      const nextAttempts = (tokenData.failed_attempts ?? 0) + 1;
      await Promise.all([
        recordFailure(),
        supabase
          .from("password_reset_tokens")
          .update({
            failed_attempts: nextAttempts,
            used: nextAttempts >= MAX_FAILED_ATTEMPTS,
          })
          .eq("id", tokenData.id),
      ]);

      return new Response(
        JSON.stringify({
          error:
            nextAttempts >= MAX_FAILED_ATTEMPTS
              ? "Too many invalid attempts. Please request a new OTP code."
              : "Invalid or expired OTP code",
        }),
        { status: nextAttempts >= MAX_FAILED_ATTEMPTS ? 429 : 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Atomically consume the OTP token before updating credentials (prevents replay/races)
    const { data: consumed } = await supabase
      .from("password_reset_tokens")
      .update({ used: true })
      .eq("id", tokenData.id)
      .eq("used", false)
      .select("id")
      .maybeSingle();

    if (!consumed) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired OTP code" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Resolve user ID via profiles table
    const { data: profileRow } = await supabase
      .from("profiles")
      .select("id")
      .ilike("email", email)
      .maybeSingle();

    if (!profileRow?.id) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired OTP code" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Update password
    const { error: updateError } = await supabase.auth.admin.updateUserById(
      profileRow.id,
      { password: newPassword }
    );

    if (updateError) {
      console.error("Error updating password:", updateError);
      throw new Error("Failed to update password");
    }

    // Clear old failed attempts for this email after successful reset
    await supabase
      .from("password_reset_rate_limits")
      .delete()
      .eq("email", email)
      .eq("action", "verify_fail");

    console.log("Password reset successful");

    return new Response(
      JSON.stringify({ success: true, message: "Password reset successfully" }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error resetting password:", error);
    return new Response(
      JSON.stringify({ error: "Unable to reset password" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);

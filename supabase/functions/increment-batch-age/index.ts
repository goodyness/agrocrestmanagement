import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { requireAdminOrCron } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const auth = await requireAdminOrCron(req, corsHeaders);
    if (auth instanceof Response) return auth;
    const supabase = auth.db;

    // Use raw SQL via rpc for atomic increment
    const { error: rpcError } = await supabase.rpc("increment_batch_ages");
    
    if (rpcError) {
      // Fallback: fetch and update individually
      const { data: batches } = await supabase
        .from("livestock_batches")
        .select("id, age_weeks")
        .eq("is_active", true);

      if (batches) {
        for (const batch of batches) {
          await supabase
            .from("livestock_batches")
            .update({ age_weeks: (batch.age_weeks || 0) + 1 })
            .eq("id", batch.id);
        }
      }
    }

    return new Response(JSON.stringify({ success: true, message: "Batch ages incremented" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("Error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import nodemailer from "npm:nodemailer@6.10.1";
import { requireRoles } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PDF_BYTES = 5 * 1024 * 1024;
const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const auth = await requireRoles(req, ["admin", "partner"], corsHeaders);
    if (auth instanceof Response) return auth;
    const { user, roles, db } = auth;

    const body = await req.json().catch(() => ({}));
    const batchId = typeof body?.batchId === "string" ? body.batchId.trim() : "";
    const pdfBase64 = typeof body?.pdfBase64 === "string" ? body.pdfBase64.trim() : "";
    const rawFileName = typeof body?.fileName === "string" ? body.fileName.trim() : "closure-report.pdf";

    if (!UUID_RE.test(batchId) || !pdfBase64) {
      return new Response(JSON.stringify({ error: "Valid batchId and pdfBase64 are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify partner assignment if caller is not an admin
    const isAdmin = roles.includes("admin");
    if (!isAdmin) {
      const { data: partnerRow } = await db
        .from("partners")
        .select("id")
        .eq("profile_id", user.id)
        .maybeSingle();
      if (!partnerRow) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { data: linkRow } = await db
        .from("partner_batches")
        .select("id")
        .eq("batch_id", batchId)
        .eq("partner_id", partnerRow.id)
        .maybeSingle();
      if (!linkRow) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Validate decoded PDF payload (bounded size and real PDF header)
    let bytes: Uint8Array;
    try {
      const bin = atob(pdfBase64);
      if (bin.length === 0 || bin.length > MAX_PDF_BYTES) {
        return new Response(JSON.stringify({ error: "Invalid PDF size" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    } catch {
      return new Response(JSON.stringify({ error: "Invalid PDF encoding" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const header = new TextDecoder().decode(bytes.subarray(0, 5));
    if (header !== "%PDF-") {
      return new Response(JSON.stringify({ error: "Attachment must be a valid PDF" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Resolve batch, closure summary, and recipients strictly from server-side database state
    const [{ data: batch }, { data: closure }] = await Promise.all([
      db.from("livestock_batches").select("id, species, species_type, date_acquired").eq("id", batchId).maybeSingle(),
      db.from("batch_closures").select("id, totals, initial_birds, survived_birds, submitted_at").eq("batch_id", batchId).maybeSingle(),
    ]);

    if (!batch || !closure) {
      return new Response(JSON.stringify({ error: "Closed batch report not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const recipients = new Set<string>();
    const envReceiver = Deno.env.get("GMAIL_RECEIVER");
    if (envReceiver && envReceiver.includes("@")) recipients.add(envReceiver.trim().toLowerCase());

    const { data: adminRoles } = await db.from("user_roles").select("user_id").eq("role", "admin");
    const { data: partnerLinks } = await db
      .from("partner_batches")
      .select("partners(profile_id)")
      .eq("batch_id", batchId);

    const profileIds = Array.from(
      new Set([
        ...(adminRoles || []).map((r: { user_id: string }) => r.user_id),
        ...(partnerLinks || []).map((pl: any) => pl?.partners?.profile_id).filter(Boolean),
      ]),
    );
    if (profileIds.length > 0) {
      const { data: profs } = await db.from("profiles").select("email").in("id", profileIds);
      for (const p of profs || []) {
        if (typeof p.email === "string" && p.email.includes("@")) {
          recipients.add(p.email.trim().toLowerCase());
        }
      }
    }

    const to = Array.from(recipients);
    if (to.length === 0) {
      return new Response(JSON.stringify({ error: "No authorized recipient configured" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const gmailUser = Deno.env.get("GMAIL_USER");
    const gmailPassword = Deno.env.get("GMAIL_APP_PASSWORD");
    if (!gmailUser || !gmailPassword) {
      return new Response(JSON.stringify({ error: "Email service is not configured" }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const batchLabel = [batch.species, batch.species_type].filter(Boolean).join(" — ") || "Livestock batch";
    const t = (closure.totals || {}) as Record<string, unknown>;
    const totalCost = Number(t.totalCost || 0);
    const revenue = Number(t.revenue || 0);
    const profit = Number(t.profit ?? revenue - totalCost);
    const survivalRate = Number(t.survivalRate || 0);
    const mortalityRate = Number(t.mortalityRate || 0);
    const safeFileName = rawFileName.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.pdf$/i, "") + ".pdf";

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden">
        <div style="background:#226e3c;color:#fff;padding:18px 22px">
          <h2 style="margin:0">Agrocrest Farm</h2>
          <p style="margin:4px 0 0;font-size:14px">Production cycle closure report</p>
        </div>
        <div style="padding:22px;color:#111">
          <p><b>${esc(batchLabel)}</b> has been closed and the final report is attached as a PDF.</p>
          <ul style="font-size:14px;line-height:1.7">
            <li>Total cost: &#8358;${esc(totalCost.toLocaleString())}</li>
            <li>Total revenue: &#8358;${esc(revenue.toLocaleString())}</li>
            <li>${profit >= 0 ? "Profit" : "Loss"}: &#8358;${esc(Math.abs(profit).toLocaleString())}</li>
            <li>Survival: ${esc(survivalRate.toFixed(1))}% (mortality ${esc(mortalityRate.toFixed(1))}%)</li>
          </ul>
          <p style="font-size:12px;color:#666;margin-top:20px">This report was generated automatically and can no longer be edited.</p>
        </div>
      </div>`;

    const transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: gmailUser, pass: gmailPassword },
    });

    try {
      await transport.sendMail({
        from: { name: "Agrocrest Farm", address: gmailUser },
        to,
        subject: `Production cycle closed - ${batchLabel}`,
        text: `${batchLabel} has been closed. Total cost: NGN ${totalCost.toLocaleString()}, Revenue: NGN ${revenue.toLocaleString()}, ${profit >= 0 ? "Profit" : "Loss"}: NGN ${Math.abs(profit).toLocaleString()}.`,
        html,
        attachments: [
          {
            filename: safeFileName,
            content: bytes,
            contentType: "application/pdf",
          },
        ],
      });
    } finally {
      transport.close();
    }

    return new Response(JSON.stringify({ success: true, sentTo: to }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("send-closure-report failed:", e);
    return new Response(JSON.stringify({ error: "Failed to send closure report" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

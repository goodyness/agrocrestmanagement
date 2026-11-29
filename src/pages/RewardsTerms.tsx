import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, FileText, ShieldCheck, Sprout } from "lucide-react";

export default function RewardsTerms() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 bg-card/95 backdrop-blur sticky top-0 z-10">
        <div className="container max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2 font-bold text-base">
            <span className="h-8 w-8 rounded-lg bg-emerald-900 text-white flex items-center justify-center">
              <Sprout className="h-4 w-4" />
            </span>
            <span>Agrocrest Farm</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate("/rewards")}>
              Customer Rewards
            </Button>
            <Button size="sm" variant="ghost" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
          </div>
        </div>
      </header>

      <main className="container max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold">AgroCrest Rewards — Terms &amp; Customer Policy</h1>
          <p className="text-sm text-muted-foreground">
            Effective for all customers participating in the AgroCrest Farm Loyalty &amp; Rewards programme.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Rewards Terms &amp; Conditions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <div>
              <h2 className="font-semibold text-foreground">1. Eligibility &amp; Enrollment</h2>
              <p>
                Any active Agrocrest Farm customer with at least a valid phone number or email address may participate. Each enrolled customer is issued one unique digital Customer QR code.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground">2. Qualifying Purchases &amp; Daily Limit</h2>
              <p>
                Any farm product purchase (including eggs, poultry, meat, or livestock) recorded by authorized Agrocrest staff via your Customer QR qualifies for a stamp, whether paid immediately or recorded as credit. To ensure fair use, a maximum of 2 qualifying purchases per calendar day (Africa/Lagos time) earn loyalty stamps unless otherwise configured by management. Additional purchases on the same day are still recorded as normal farm sales and refresh your streak timer.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground">3. Continuous Milestones &amp; Streak Rules</h2>
              <p>
                Reward milestones (for example, 10, 25, or 40 qualifying purchases) are configured by Agrocrest management and continue across calendar months until your streak breaks or is reset. You must record at least one qualifying purchase within the configured inactivity window (default 5 days) to keep your active streak alive. If the window expires, the streak pauses as broken and a subsequent purchase begins a new cycle from slot 1 unless an administrator restores the broken streak.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground">4. Gift Unlocking &amp; Redemption</h2>
              <p>
                Gifts are unlocked automatically once your cycle count reaches an active milestone. Unlocked gifts must be claimed in person by presenting your Customer QR to authorized Agrocrest staff, who will verify and mark the reward as delivered. Gifts are non-transferable and cannot be exchanged for cash unless approved by management.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground">5. Programme Integrity &amp; Changes</h2>
              <p>
                Customer Loyalty Book views are strictly read-only; all stamps, streak restorations, cycle resets, and reward deliveries are verified and logged server-side. Agrocrest Farm reserves the right to void fraudulent or cancelled sale entries, adjust reward tiers, or update programme rules at any time.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Customer Privacy &amp; Data Policy
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <div>
              <h2 className="font-semibold text-foreground">1. Information We Collect</h2>
              <p>
                When you create a customer profile or are enrolled by staff, Agrocrest stores your name, phone number, optional email address, optional delivery/pickup address, customer type, and purchase/reward history linked to your account.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground">2. How Your Data Is Used</h2>
              <p>
                Your details are used solely to record farm purchases, track your AgroCrest Rewards progress, verify gift redemptions via your QR code, and (when an email address is provided) send welcome messages, purchase progress updates, and streak-expiry reminders.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground">3. Passwordless Lookup &amp; Data Protection</h2>
              <p>
                For convenience at checkout, customers sign in with their phone number or email without a password. To protect privacy, public lookup masks contact details and never exposes internal credit limits, balances, or home addresses. Your Customer QR contains an opaque token that only authorized Agrocrest staff can scan while signed in.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground">4. Updates &amp; Opt-Out</h2>
              <p>
                We never sell or share customer data with third parties. To update your phone/email or opt out of email reminders, contact Agrocrest Farm staff directly.
              </p>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

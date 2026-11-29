import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { currentCalendarMonth } from '@/lib/managerMonthlyReport';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultManagerName?: string;
}

export default function ManagerEmailTestDialog({ open, onOpenChange, defaultManagerName }: Props) {
  const [template, setTemplate] = useState<'prep_reminder' | 'monthly_reminder' | 'auto_pause_admin'>('prep_reminder');
  const [to, setTo] = useState('');
  const [managerName, setManagerName] = useState(defaultManagerName || 'Sample Farm Manager');
  const [reportMonth, setReportMonth] = useState(currentCalendarMonth());
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (defaultManagerName) setManagerName(defaultManagerName);
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setTo(prev => prev || data.user!.email!);
    });
  }, [open, defaultManagerName]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!to.trim()) { toast.error('Enter a recipient email'); return; }
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke('manager-monthly-report', {
        body: {
          action: 'test_email',
          template,
          to: to.trim(),
          managerName: managerName.trim() || 'Sample Farm Manager',
          reportMonth,
        },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message || 'Failed to send test email');
      toast.success(`Test email sent to ${data.sent_to}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to send test email');
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" /> Test monthly report email template
          </DialogTitle>
          <DialogDescription>
            Send a live styled test email using the configured farm SMTP account.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSend} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="test-email-template">Email template</Label>
            <Select value={template} onValueChange={v => setTemplate(v as 'prep_reminder' | 'monthly_reminder' | 'auto_pause_admin')}>
              <SelectTrigger id="test-email-template"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="prep_reminder">Day-before month-end prep notice &amp; format (to manager)</SelectItem>
                <SelectItem value="monthly_reminder">End-of-month reminder (sent to manager)</SelectItem>
                <SelectItem value="auto_pause_admin">5-day auto-pause alert (sent to admin)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="test-email-to">Send test email to</Label>
            <Input id="test-email-to" type="email" required value={to} onChange={e => setTo(e.target.value)} placeholder="you@example.com" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="test-manager-name">Manager name</Label>
              <Input id="test-manager-name" maxLength={120} value={managerName} onChange={e => setManagerName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="test-report-month">Report month</Label>
              <Input id="test-report-month" type="month" value={reportMonth} onChange={e => setReportMonth(e.target.value)} />
            </div>
          </div>
          <Button type="submit" disabled={sending} className="w-full">
            {sending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            {sending ? 'Sending test email…' : 'Send test email'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
import type { Metadata } from "next";
import { PolicyShell } from "@/components/PolicyShell";
import { APP_CONFIG } from "@/lib/config";

export const metadata: Metadata = {
  title: `Contact — ${APP_CONFIG.name}`,
};

export default function ContactPage() {
  return (
    <PolicyShell title="Contact & Support">
      <p>
        {APP_CONFIG.name} is an independent entertainment web app operated by{" "}
        <strong>{APP_CONFIG.companyName}</strong>.
      </p>

      <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Support Email
        </div>
        <div className="mt-1 font-mono text-sm font-bold text-amber-300">
          {APP_CONFIG.supportEmail}
        </div>
      </div>

      <p className="text-xs text-slate-400">
        When reaching out about a payment or error, please include your{" "}
        <strong>Order Reference ID</strong> (<code>CB-ORD-...</code>) or{" "}
        <strong>Error Reference ID</strong> (<code>CB-...</code>) shown in the
        app so we can assist quickly.
      </p>
    </PolicyShell>
  );
}

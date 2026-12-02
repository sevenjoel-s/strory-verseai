import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CreditCard,
  Download,
  HelpCircle,
  Moon,
  Settings as SettingsIcon,
  Shield,
  Sun,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { FAQ_ITEMS, PRICING_TIERS } from '../../data/catalog';
import { apiFetch } from '../../lib/firebase';
import {
  adminListAuditLogs,
  adminListUsers,
  adminModerateListing,
  adminUpdateUser,
  listActiveMarketplace,
  listCreditTransactions,
  listUserOrders,
  updateUserProfile,
} from '../../lib/firestoreStore';
import type {
  AuditLogDoc,
  CreditTxDoc,
  MarketplaceListingDoc,
  OrderDoc,
  StoryProject,
  UserAccount,
} from '../../types/storyverse';

interface BillingAdminSettingsViewProps {
  mode: 'billing' | 'settings' | 'help' | 'admin';
  projects: StoryProject[];
}

export const BillingAdminSettingsView: React.FC<BillingAdminSettingsViewProps> = ({ mode, projects }) => {
  const {
    firebaseUser,
    account,
    isAdmin,
    theme,
    notifications,
    toggleTheme,
    refreshAccount,
    markAlertRead,
    signOutUser,
  } = useAuth();

  // Billing state
  const [annual, setAnnual] = useState(true);
  const [creditTxs, setCreditTxs] = useState<CreditTxDoc[]>([]);
  const [orders, setOrders] = useState<OrderDoc[]>([]);
  const [billingMsg, setBillingMsg] = useState<string | null>(null);
  const [billingErr, setBillingErr] = useState<string | null>(null);
  const [stripeConfigured, setStripeConfigured] = useState<boolean | null>(null);

  // Settings state
  const [displayName, setDisplayName] = useState(account?.displayName || '');
  const [authorBio, setAuthorBio] = useState(account?.authorBio || '');
  const [authorWebsite, setAuthorWebsite] = useState(account?.authorWebsite || '');
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  // Admin state
  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDoc[]>([]);
  const [listings, setListings] = useState<MarketplaceListingDoc[]>([]);
  const [health, setHealth] = useState<{ geminiConfigured?: boolean; stripeConfigured?: boolean } | null>(null);
  const [adminMsg, setAdminMsg] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(account?.displayName || '');
    setAuthorBio(account?.authorBio || '');
    setAuthorWebsite(account?.authorWebsite || '');
  }, [account?.uid]);

  useEffect(() => {
    if (mode === 'billing' && firebaseUser) {
      listCreditTransactions(firebaseUser.uid).then(setCreditTxs).catch(() => {});
      listUserOrders(firebaseUser.uid).then(setOrders).catch(() => {});
      fetch('/api/health')
        .then((r) => r.json())
        .then((d) => setStripeConfigured(Boolean(d.stripeConfigured)))
        .catch(() => {});
    }
    if (mode === 'admin' && isAdmin) {
      adminListUsers().then(setUsersList).catch(() => {});
      adminListAuditLogs().then(setAuditLogs).catch(() => {});
      listActiveMarketplace().then(setListings).catch(() => {});
      fetch('/api/health')
        .then((r) => r.json())
        .then(setHealth)
        .catch(() => {});
    }
  }, [mode, firebaseUser?.uid, isAdmin]);

  const startStripeCheckout = async (payload: Record<string, unknown>) => {
    setBillingErr(null);
    setBillingMsg(null);
    try {
      const body = await apiFetch<{ url?: string }>('/api/billing/create-checkout-session', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (body.url) {
        window.location.href = body.url;
      }
    } catch (err) {
      setBillingErr(err instanceof Error ? err.message : 'Unable to start checkout.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSettingsMsg(null);
    await updateUserProfile(firebaseUser.uid, {
      displayName: displayName.trim() || 'Creator',
      authorBio: authorBio.trim(),
      authorWebsite: authorWebsite.trim(),
    });
    await refreshAccount();
    setSettingsMsg('Profile & author imprint details saved.');
  };

  const handleExportPersonalData = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      account,
      projects,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'story-verse-personal-data.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'billing') {
    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2">
              <CreditCard className="w-6 h-6 text-[#0066FF]" />
              Credits & Subscription Billing
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Current Plan: <span className="font-bold uppercase">{account?.plan || 'free'}</span> · Available Credits:{' '}
              <span className="font-bold font-mono-num tabular-nums">{account?.credits ?? 0}</span>
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-white/15 p-1 bg-white dark:bg-[#111740] text-xs font-semibold">
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${!annual ? 'sv-gradient-primary text-white' : ''}`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${annual ? 'sv-gradient-primary text-white' : ''}`}
            >
              Annual (Save 20%)
            </button>
          </div>
        </div>

        {stripeConfigured === false && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-300 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Stripe Checkout Requires Server Credentials</div>
              <p className="text-xs mt-1">
                Configure <code>STRIPE_SECRET_KEY</code> and <code>STRIPE_WEBHOOK_SECRET</code> in environment secrets to enable live card checkout. Transactions are never simulated without Stripe credentials.
              </p>
            </div>
          </div>
        )}

        {billingErr && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">
            {billingErr}
          </div>
        )}
        {billingMsg && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-500">
            {billingMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {PRICING_TIERS.map((tier) => {
            const price = annual ? tier.annualPrice : tier.monthlyPrice;
            const isCurrent = account?.plan === tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-2xl border p-6 flex flex-col justify-between ${
                  'featured' in tier && tier.featured
                    ? 'border-[#0066FF] bg-white dark:bg-[#131D54]'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740]'
                }`}
              >
                <div>
                  <div className="text-sm font-bold">{tier.name}</div>
                  <div className="text-xs text-slate-500 mb-3">{tier.audience}</div>
                  <div className="text-3xl font-extrabold font-mono-num tabular-nums mb-1">
                    ${price}
                    <span className="text-xs font-normal text-slate-500">/mo</span>
                  </div>
                  <div className="text-xs font-semibold text-[#0066FF] dark:text-[#00E6FF] mb-4">{tier.credits}</div>
                  <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 mb-6">
                    {tier.limits.map((lim) => (
                      <li key={lim} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0066FF] shrink-0 mt-0.5" />
                        <span>{lim}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {tier.id === 'free' ? (
                  <div className="py-2 text-center text-xs font-semibold text-slate-500">
                    {isCurrent ? 'Current Plan' : 'Included Base Tier'}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isCurrent}
                    onClick={() =>
                      startStripeCheckout({
                        mode: 'subscription',
                        planId: tier.id,
                        billingCycle: annual ? 'annual' : 'monthly',
                      })
                    }
                    className="w-full py-2.5 rounded-xl sv-gradient-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {isCurrent ? 'Current Plan' : `Upgrade to ${tier.name}`}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Credit Top-up Packs */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
          <h2 className="font-bold text-base mb-3">Pay-Per-Book Credit Top-Ups</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { id: 'pack_100', label: '100 AI Creation Credits', price: '$9.00' },
              { id: 'pack_500', label: '500 AI Creation Credits', price: '$29.00' },
            ].map((pack) => (
              <div key={pack.id} className="rounded-xl border border-slate-200 dark:border-white/10 p-4 flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm">{pack.label}</div>
                  <div className="text-xs text-slate-500 font-mono-num">{pack.price} one-time</div>
                </div>
                <button
                  type="button"
                  onClick={() => startStripeCheckout({ mode: 'credits', creditPack: pack.id })}
                  className="px-4 py-2 rounded-xl sv-gradient-primary text-white text-xs font-semibold cursor-pointer"
                >
                  Purchase
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* History Tables */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
            <h2 className="font-bold text-base mb-3">Credit Ledger ({creditTxs.length})</h2>
            <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs max-h-64 overflow-y-auto">
              {creditTxs.length === 0 ? (
                <p className="text-slate-500">No credit transactions recorded yet.</p>
              ) : (
                creditTxs.map((tx) => (
                  <div key={tx.id} className="py-2 flex items-center justify-between gap-2">
                    <span>{tx.reason}</span>
                    <span className="font-mono-num tabular-nums font-bold">{tx.delta}</span>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
            <h2 className="font-bold text-base mb-3">Orders History ({orders.length})</h2>
            <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs max-h-64 overflow-y-auto">
              {orders.length === 0 ? (
                <p className="text-slate-500">No orders placed yet.</p>
              ) : (
                orders.map((ord) => (
                  <div key={ord.id} className="py-2 flex items-center justify-between gap-2">
                    <span>{ord.itemTitle}</span>
                    <span className="font-mono-num tabular-nums">
                      ${(ord.amountCents / 100).toFixed(2)} · {ord.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'help') {
    return (
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-[#0066FF]" />
            Help Center & Creator Guides
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Answers for multi-chapter consistency, comic & manga layout, EPUB 3 validation, and publishing workflows.
          </p>
        </div>
        <div className="space-y-3">
          {FAQ_ITEMS.map((faq) => (
            <div
              key={faq.q}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-5"
            >
              <h3 className="font-bold text-sm mb-2">{faq.q}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'admin') {
    if (!isAdmin) {
      return (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-10 text-center">
          <Shield className="w-8 h-8 text-rose-500 mx-auto mb-2" />
          <h2 className="text-lg font-bold">Administrator Access Required</h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            This control panel is restricted to verified Story Verse administrators.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2">
              <Shield className="w-6 h-6 text-[#FF9800]" />
              Platform Administration
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Manage creator accounts, credits, marketplace moderation, audit logs, and backend integration health.
            </p>
          </div>
          {health && (
            <div className="flex gap-3 text-xs font-mono-num">
              <span className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15">
                Gemini AI: {health.geminiConfigured ? 'Configured' : 'Missing'}
              </span>
              <span className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15">
                Stripe: {health.stripeConfigured ? 'Configured' : 'Not Set'}
              </span>
            </div>
          )}
        </div>

        {adminMsg && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-500">
            {adminMsg}
          </div>
        )}

        {/* Users Table */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 overflow-x-auto">
          <h2 className="font-bold text-base mb-4">Registered Users ({usersList.length})</h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500">
                <th className="py-2 pr-4">Creator</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Plan</th>
                <th className="py-2 pr-4">Credits</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {usersList.map((u) => (
                <tr key={u.uid}>
                  <td className="py-2.5 pr-4 font-semibold">{u.displayName}</td>
                  <td className="py-2.5 pr-4">{u.email}</td>
                  <td className="py-2.5 pr-4 uppercase">{u.plan}</td>
                  <td className="py-2.5 pr-4 font-mono-num tabular-nums">{u.credits}</td>
                  <td className="py-2.5 pr-4">{u.suspended ? 'Suspended' : 'Active'}</td>
                  <td className="py-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminUpdateUser(u.uid, { credits: u.credits + 100 });
                        setUsersList(await adminListUsers());
                        setAdminMsg(`Granted +100 credits to ${u.email}.`);
                      }}
                      className="px-2.5 py-1 rounded border border-slate-200 dark:border-white/15 cursor-pointer"
                    >
                      +100 Credits
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminUpdateUser(u.uid, { suspended: !u.suspended });
                        setUsersList(await adminListUsers());
                        setAdminMsg(`${u.suspended ? 'Restored' : 'Suspended'} ${u.email}.`);
                      }}
                      className="px-2.5 py-1 rounded border border-rose-500/40 text-rose-500 cursor-pointer"
                    >
                      {u.suspended ? 'Restore' : 'Suspend'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Marketplace Moderation */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
            <h2 className="font-bold text-base mb-3">Marketplace Listings ({listings.length})</h2>
            <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs max-h-72 overflow-y-auto">
              {listings.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold">{item.title}</div>
                    <div className="text-slate-500">By {item.sellerName} · {item.status}</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminModerateListing(item.id, 'flagged');
                        setListings(await listActiveMarketplace());
                        setAdminMsg(`Flagged listing "${item.title}".`);
                      }}
                      className="px-2.5 py-1 rounded border border-amber-500/40 text-amber-500 cursor-pointer"
                    >
                      Flag
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminModerateListing(item.id, 'removed');
                        setListings(await listActiveMarketplace());
                        setAdminMsg(`Removed listing "${item.title}".`);
                      }}
                      className="px-2.5 py-1 rounded border border-rose-500/40 text-rose-500 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Audit Logs */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
            <h2 className="font-bold text-base mb-3">Audit Logs ({auditLogs.length})</h2>
            <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs max-h-72 overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2">
                  <div className="font-semibold">{log.action}</div>
                  <div className="text-slate-500">
                    {log.actorEmail || log.actorId} · {log.details || log.targetId}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Settings
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-[#0066FF]" />
          Account Settings & Preferences
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Update your author profile, manage workspace theme, export your data, and review alerts.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-4"
        >
          <h2 className="font-bold text-base">Author Profile</h2>
          <div className="text-xs text-slate-500">
            Account UID: <code className="font-mono-num">{firebaseUser?.uid}</code>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Display / Pen Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Author Bio (used in EPUB & About Author)</label>
            <textarea
              rows={3}
              value={authorBio}
              onChange={(e) => setAuthorBio(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] p-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Website / Portfolio URL</label>
            <input
              type="url"
              value={authorWebsite}
              onChange={(e) => setAuthorWebsite(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-sm"
            />
          </div>
          {settingsMsg && <div className="text-xs text-emerald-500 font-medium">{settingsMsg}</div>}
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold cursor-pointer"
          >
            Save Profile
          </button>
        </form>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-4">
            <h2 className="font-bold text-base">Workspace & Data Controls</h2>
            <div className="flex items-center justify-between text-sm">
              <span>Appearance Theme</span>
              <button
                type="button"
                onClick={toggleTheme}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
              </button>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span>Export Personal Data (JSON)</span>
              <button
                type="button"
                onClick={handleExportPersonalData}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Export JSON
              </button>
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex justify-end">
              <button
                type="button"
                onClick={signOutUser}
                className="px-4 py-2 rounded-xl border border-rose-500/40 text-rose-500 text-xs font-semibold cursor-pointer"
              >
                Sign Out of Studio
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#0066FF]" />
              Notifications ({notifications.length})
            </h2>
            <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
              {notifications.length === 0 ? (
                <p className="text-slate-500">No notifications yet.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3 flex items-start justify-between gap-2 ${
                      n.read ? 'border-slate-200 dark:border-white/10 opacity-60' : 'border-[#0066FF]/40'
                    }`}
                  >
                    <div>
                      <div className="font-bold">{n.title}</div>
                      <div className="text-slate-500">{n.message}</div>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => markAlertRead(n.id)}
                        className="text-[#0066FF] dark:text-[#00E6FF] font-semibold shrink-0 cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

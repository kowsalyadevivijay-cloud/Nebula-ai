import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  X,
  Coins,
  Check,
  ShieldCheck,
  Loader2,
  Receipt,
  Sparkles,
  Copy,
  AlertTriangle,
  Zap,
  Printer,
} from "lucide-react";
import { billingApi } from "../../services/api";
import { setUser } from "../../store/slices/userSlice";
import {
  setBillingOpen,
  pushToast,
  triggerConfetti,
} from "../../store/slices/uiSlice";

const FALLBACK_PLANS = [
  {
    id: "free",
    label: "Free",
    rank: 0,
    priceInr: 0,
    credits: 100,
    features: ["Chat, Search & Docs Nexus", "20-message Redis memory", "Live Sandbox preview"],
  },
  {
    id: "starter",
    label: "Starter",
    rank: 1,
    priceInr: 199,
    credits: 500,
    features: ["All Free features", "PDF, PPT & Flux Vision", "Priority Search & Coding"],
  },
  {
    id: "pro",
    label: "Pro",
    rank: 2,
    priceInr: 499,
    credits: 1500,
    badge: "Popular",
    features: ["All Starter features", "Heavy War Room & Flows", "High-volume creative decks"],
  },
  {
    id: "ultra",
    label: "Ultra",
    rank: 3,
    priceInr: 999,
    credits: 4000,
    badge: "Best Value",
    features: ["All Pro features", "4,000 pooled credits", "Full studio capacity"],
  },
];

const FALLBACK_TOPUPS = [
  {
    id: "topup_250",
    label: "Boost Pack",
    priceInr: 99,
    credits: 250,
    description: "One-time +250 credits usable on any plan tier.",
  },
];

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function downloadReceiptHtml(payment, user) {
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Nebula AI Receipt</title>
<style>body{font-family:Inter,system-ui,sans-serif;background:#070818;color:#f1f5f9;padding:40px}
.card{max-width:520px;margin:0 auto;background:#111536;border:1px solid rgba(56,189,248,.4);border-radius:20px;padding:28px}
h1{color:#38bdf8;font-size:20px;margin:0 0 6px}p{margin:6px 0;font-size:13px;color:#cbd5e1}
.row{display:flex;justify-content:space-between;border-top:1px solid rgba(255,255,255,.08);padding-top:10px;margin-top:10px}</style>
</head><body><div class="card">
<h1>Nebula AI — Payment Receipt (Test Mode)</h1>
<p>Account: ${user?.name || "User"} (${user?.email || ""})</p>
<div class="row"><span>Receipt #</span><strong>${payment.receiptNumber || payment.razorpayOrderId}</strong></div>
<div class="row"><span>Order ID</span><strong>${payment.razorpayOrderId}</strong></div>
<div class="row"><span>Plan / Pack</span><strong style="text-transform:uppercase">${payment.targetPlanId || payment.plan}</strong></div>
<div class="row"><span>Credits Added</span><strong>+${payment.creditsToGrant || payment.creditsAdded} cr</strong></div>
<div class="row"><span>Amount Paid</span><strong>₹${payment.amountInr} INR</strong></div>
<div class="row"><span>Status</span><strong style="color:#38bdf8;text-transform:uppercase">${payment.status}</strong></div>
<div class="row"><span>Date</span><strong>${new Date(payment.createdAt).toLocaleString()}</strong></div>
</div></body></html>`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nebula-receipt-${payment.receiptNumber || payment.razorpayOrderId}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function BillingModal() {
  const dispatch = useDispatch();
  const billingOpen = useSelector((state) => state.ui.billingOpen);
  const user = useSelector((state) => state.user.user);

  const [tab, setTab] = useState("plans");
  const [plans, setPlans] = useState(FALLBACK_PLANS);
  const [topups, setTopups] = useState(FALLBACK_TOPUPS);
  const [loadingId, setLoadingId] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [copiedOrder, setCopiedOrder] = useState("");

  useEffect(() => {
    if (!billingOpen) return;
    let active = true;
    billingApi
      .getPlans()
      .then(({ data }) => {
        if (!active) return;
        if (Array.isArray(data?.plans) && data.plans.length) setPlans(data.plans);
        if (Array.isArray(data?.topups) && data.topups.length) setTopups(data.topups);
      })
      .catch(() => {});

    function onKeyDown(e) {
      if (e.key === "Escape") dispatch(setBillingOpen(false));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      active = false;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [billingOpen, dispatch]);

  function refreshHistory() {
    setHistoryLoading(true);
    billingApi
      .getHistory()
      .then(({ data }) => setHistory(data.payments || []))
      .catch(() => setHistory([]))
      .finally(() => setHistoryLoading(false));
  }

  useEffect(() => {
    if (billingOpen && tab === "history") {
      refreshHistory();
    }
  }, [billingOpen, tab]);

  if (!billingOpen) return null;

  const currentTierId = String(user?.planTier || user?.plan || "free").toLowerCase();
  const currentPlan = plans.find((p) => p.id === currentTierId) || plans[0];
  const credits = user?.credits ?? 0;
  const maxMeter = Math.max(100, currentPlan?.credits || 100);
  const meterPct = Math.min(100, Math.round((credits / maxMeter) * 100));
  const lowCredits = credits <= 15;

  async function startCheckout(targetPlanId, kind, labelText) {
    setErrorMsg("");
    setLoadingId(targetPlanId);
    try {
      const { data: orderData } = await billingApi.createOrder({ targetPlanId, kind });
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setErrorMsg("Could not load Razorpay Checkout SDK. Check your connection.");
        return;
      }

      const options = {
        key: orderData.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "Nebula AI",
        description: `${labelText} (+${orderData.creditsToGrant} cr) — Test Mode`,
        order_id: orderData.orderId,
        prefill: {
          name: user?.name || "",
          email: user?.email || "",
        },
        theme: { color: "#38bdf8" },
        handler: async (response) => {
          try {
            const { data: verified } = await billingApi.verifyPayment({
              orderId: orderData.orderId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            dispatch(setUser(verified.user));
            dispatch(triggerConfetti());
            dispatch(
              pushToast({
                type: "success",
                message: `Payment verified! ${verified.planTier.toUpperCase()} tier • ${verified.credits} credits.`,
              })
            );
            refreshHistory();
            setTab("history");
          } catch (err) {
            setErrorMsg(err.response?.data?.message || "Payment verification failed.");
          }
        },
      };

      const rz = new window.Razorpay(options);
      rz.on("payment.failed", (resp) => {
        setErrorMsg(resp?.error?.description || "Test payment failed or cancelled.");
      });
      rz.open();
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message || "Could not start checkout. Check server Razorpay keys."
      );
    } finally {
      setLoadingId("");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-md sm:p-5"
      onClick={() => dispatch(setBillingOpen(false))}
    >
      <div
        className="glass-strong animate-float-up relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-sky-500 to-violet-600 text-white shadow-lg shadow-blue-500/20">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Billing Studio
                </h2>
                <span className="rounded-full border border-sky-500/35 bg-sky-500/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-500">
                  Test Mode
                </span>
              </div>
              <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                Active tier: <strong className="uppercase text-sky-500">{currentTierId}</strong> • {credits} credits remaining
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => dispatch(setBillingOpen(false))}
            aria-label="Close billing"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-[var(--surface-hover)] hover:text-rose-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 rounded-xl border border-[var(--glass-border)] bg-white/40 p-1 text-xs dark:bg-slate-900/60">
          {[
            { id: "plans", label: "Upgrade Plans" },
            { id: "topup", label: "Top Up Credits" },
            { id: "history", label: "Usage & Receipts" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg py-2 font-semibold transition ${
                tab === item.id
                  ? "bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-2xl border border-[var(--glass-border)] bg-white/40 p-3.5 dark:bg-white/[0.03]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Credit Balance
            </span>
            <span className={`tabular-nums font-bold ${lowCredits ? "text-rose-500" : "text-sky-500"}`}>
              {credits} cr {lowCredits ? "(Low)" : ""}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                lowCredits ? "bg-rose-500" : "bg-gradient-to-r from-blue-600 to-violet-500"
              }`}
              style={{ width: `${meterPct}%` }}
            />
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {tab === "plans" && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {plans.map((plan) => {
                const isCurrent = plan.id === currentTierId;
                const isIncluded = plan.rank < currentPlan.rank;
                const isUpgrade = plan.rank > currentPlan.rank;
                const diffInr = Math.max(0, plan.priceInr - currentPlan.priceInr);
                const diffCredits = Math.max(0, plan.credits - currentPlan.credits);

                return (
                  <div
                    key={plan.id}
                    className={`tilt-card relative flex flex-col rounded-2xl border p-4 ${
                      isCurrent
                        ? "border-sky-500/60 bg-sky-500/12"
                        : plan.badge && isUpgrade
                          ? "border-sky-500/40 bg-sky-500/5"
                          : "border-[var(--glass-border)] bg-white/40 dark:bg-white/[0.03]"
                    }`}
                  >
                    {isCurrent ? (
                      <span className="absolute -top-2.5 right-3 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        Current Plan
                      </span>
                    ) : (
                      plan.badge && (
                        <span className="absolute -top-2.5 right-3 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          <Sparkles className="h-2.5 w-2.5" />
                          {plan.badge}
                        </span>
                      )
                    )}

                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {plan.label}
                    </h3>
                    <p className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                      ₹{plan.priceInr}
                    </p>
                    <p className="tabular-nums text-xs font-medium text-sky-500">
                      {plan.id === "free" ? `${plan.credits} starter cr` : `${plan.credits} total cr`}
                    </p>

                    <ul className="mt-3 flex-1 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      {(plan.features || []).map((f) => (
                        <li key={f} className="flex items-start gap-1.5">
                          <Check className="mt-0.5 h-3 w-3 shrink-0 text-sky-500" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>

                    {isUpgrade ? (
                      <button
                        type="button"
                        disabled={loadingId === plan.id}
                        onClick={() => startCheckout(plan.id, "upgrade", `${plan.label} Upgrade`)}
                        className="tabular-nums mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 px-3 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
                      >
                        {loadingId === plan.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>
                          Upgrade • Pay ₹{diffInr}
                        </span>
                      </button>
                    ) : (
                      <div className="mt-4 rounded-xl border border-[var(--glass-border)] py-2 text-center text-[11px] font-semibold text-slate-400">
                        {isCurrent ? "Active Tier" : isIncluded ? "Included" : "Free Tier"}
                      </div>
                    )}
                    {isUpgrade && (
                      <p className="tabular-nums mt-1.5 text-center text-[10px] text-slate-400">
                        Adds +{diffCredits} credits
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-sky-500/25 bg-sky-500/8 px-3.5 py-2.5 text-xs text-sky-700 dark:text-sky-300">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>Razorpay Test Mode:</strong> No real money is charged. Upgrades charge only the exact price difference calculated securely on the server.
              </span>
            </div>
          </div>
        )}

        {tab === "topup" && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {topups.map((pack) => (
              <div
                key={pack.id}
                className="glass-panel flex flex-col justify-between rounded-2xl border border-sky-500/35 p-5"
              >
                <div>
                  <div className="flex items-center gap-2 text-sky-500">
                    <Zap className="h-4 w-4" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                      {pack.label}
                    </span>
                  </div>
                  <p className="tabular-nums mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
                    ₹{pack.priceInr}
                  </p>
                  <p className="tabular-nums mt-0.5 text-sm font-semibold text-sky-500">
                    +{pack.credits} credits
                  </p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {pack.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={loadingId === pack.id}
                  onClick={() => startCheckout(pack.id, "topup", pack.label)}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
                >
                  {loadingId === pack.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Buy +{pack.credits} Credits</span>
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === "history" && (
          <div className="mt-4">
            {historyLoading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
                <span>Loading receipts...</span>
              </div>
            ) : history.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center text-xs text-slate-400">
                <Receipt className="mb-2 h-8 w-8 opacity-40" />
                <p>No payment receipts yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {history.map((item) => (
                  <div
                    key={item._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--glass-border)] bg-white/40 px-3.5 py-2.5 text-xs dark:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-slate-700 dark:text-slate-200">
                          {item.receiptNumber || `${item.razorpayOrderId.slice(0, 16)}…`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(item.razorpayOrderId);
                            setCopiedOrder(item._id);
                            setTimeout(() => setCopiedOrder(""), 1400);
                          }}
                          aria-label="Copy order ID"
                          className="text-slate-400 hover:text-sky-500"
                        >
                          {copiedOrder === item._id ? (
                            <Check className="h-3 w-3 text-sky-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-sky-500">
                        {item.targetPlanId || item.plan}
                      </span>
                      <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                        ₹{item.amountInr}
                      </span>
                      <span className="tabular-nums text-sky-500">
                        +{item.creditsToGrant || item.creditsAdded} cr
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          item.status === "paid"
                            ? "bg-sky-500/20 text-sky-500"
                            : item.status === "failed"
                              ? "bg-rose-500/20 text-rose-500"
                              : "bg-amber-500/20 text-amber-500"
                        }`}
                      >
                        {item.status}
                      </span>
                      {item.status === "paid" && (
                        <button
                          type="button"
                          onClick={() => downloadReceiptHtml(item, user)}
                          aria-label="Download receipt"
                          title="Save receipt"
                          className="rounded-lg border border-[var(--glass-border)] p-1 text-slate-400 hover:border-sky-500/40 hover:text-sky-500"
                        >
                          <Printer className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

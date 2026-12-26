import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Server } from "lucide-react";

function isLocalhost() {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

export default function ColdStartBanner() {
  const visible = useSelector((state) => state.ui.coldStartVisible);
  const [seconds, setSeconds] = useState(4);

  useEffect(() => {
    if (!visible) {
      setSeconds(4);
      return;
    }
    const timer = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [visible]);

  if (!visible) return null;

  const local = isLocalhost();

  return (
    <div className="animate-float-up fixed top-3 left-1/2 z-[65] flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-500/40 bg-slate-950/90 px-4 py-2 text-xs text-amber-200 shadow-xl backdrop-blur-md">
      <Server className="h-3.5 w-3.5 animate-pulse text-amber-400" />
      <span className="tabular-nums">
        {local
          ? `Backend response is slow (>4s) — check server terminal (${seconds}s)`
          : `Waking up free backend server — usually ~30–60s on first load (${seconds}s)`}
      </span>
    </div>
  );
}

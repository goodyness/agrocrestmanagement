import { useEffect, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";

export default function OfflineStatusBanner() {
  const [online, setOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [justReconnected, setJustReconnected] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const handleOffline = () => {
      setOnline(false);
      setJustReconnected(false);
      if (timer) clearTimeout(timer);
    };
    const handleOnline = () => {
      setOnline(true);
      setJustReconnected(true);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setJustReconnected(false), 3500);
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (online && !justReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-0 inset-x-0 z-[100] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 shadow-sm transition-colors ${
        online
          ? "bg-emerald-600 text-white"
          : "bg-amber-600 text-white"
      }`}
    >
      {online ? (
        <>
          <Wifi className="h-3.5 w-3.5 shrink-0" />
          <span>Connection restored — you are back online.</span>
        </>
      ) : (
        <>
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>You are offline. Form drafts stay saved locally, but wait for signal before submitting.</span>
        </>
      )}
    </div>
  );
}

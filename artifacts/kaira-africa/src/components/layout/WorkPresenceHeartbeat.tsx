import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequestJson } from "@/lib/api-client";

type CurrentWorkTime = { entry: { id: string } | null };

/** Keeps explicit work-session presence current across every authenticated Kaira app page. */
export function WorkPresenceHeartbeat() {
  const current = useQuery({
    queryKey: ["work-time-current"],
    queryFn: () => apiRequestJson<CurrentWorkTime>("/work/time-entries/current"),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
  const activeId = current.data?.entry?.id;

  useEffect(() => {
    if (!activeId) return;
    const heartbeat = () => {
      if (document.visibilityState !== "visible") return;
      void apiRequestJson(`/work/time-entries/${activeId}/heartbeat`, { method: "POST" }).catch(() => undefined);
    };
    const pause = () => {
      void apiRequestJson(`/work/time-entries/${activeId}/pause`, { method: "POST" }).catch(() => undefined);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") heartbeat();
      else pause();
    };
    heartbeat();
    const timer = window.setInterval(heartbeat, 15000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [activeId]);

  return null;
}

"use client";
import { useEffect, useRef, useState } from "react";
import { Cloud, Unplug, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PortableGoogleDriveBackup } from "@/features/settings/portable-google-drive-backup";
import { SuccessToast } from "@/components/feedback/success-toast";
import { clearGoogleDriveSession, getGoogleDriveSession, setGoogleDriveSession, revokeGoogleDriveSession } from "@/backup/google-drive/google-drive-session";

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(options: {
            client_id: string;
            scope: string;
            callback: (response: { access_token?: string; error?: string; expires_in?: number }) => void;
          }): { requestAccessToken(options?: { prompt?: string }): void };
          revoke(token: string, callback?: () => void): void;
        };
      };
    };
  }
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_ID ?? "";
const GOOGLE_DRIVE_STATUS_EVENT = "budgetnest:google-drive-status";
const GOOGLE_DRIVE_DISCONNECT_EVENT = "budgetnest:google-drive-disconnect";

export function GoogleDriveSyncManager({embedded=false}:{embedded?:boolean}={}) {
  const [token, setToken] = useState(() => getGoogleDriveSession().token);
  const [email, setEmail] = useState(() => getGoogleDriveSession().email);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ severity: "success" | "error"; message: string } | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(() => getGoogleDriveSession().expiresAt);
  const [expired, setExpired] = useState(() => !getGoogleDriveSession().token);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const client = useRef<{ requestAccessToken(options?: { prompt?: string }): void } | null>(null);

  useEffect(() => {
    let active = true;
    const initialize = () => {
      if (!active || !window.google?.accounts.oauth2) return;
      setReady(true);
      if (!CLIENT_ID) return;
      client.current = window.google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: "https://www.googleapis.com/auth/drive.file openid email",
        callback: async response => {
          if (response.error || !response.access_token) {
            setConnecting(false);
            const message = response.error || "Google authorization failed. Please try connecting again.";
            setError(message);
            setToast({ severity: "error", message: `Failed to connect to Google Drive: ${message}` });
            return;
          }
          try {
            const profileResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
              headers: { Authorization: `Bearer ${response.access_token}` },
            });
            if (!profileResponse.ok) throw new Error("Google connected, but the account email could not be retrieved.");
            const profile = await profileResponse.json() as { email?: string };
            const email = typeof profile.email === "string" ? profile.email : "";
            const tokenExpiresAt = Date.now() + (response.expires_in ?? 3600) * 1000;
            setToken(response.access_token);
            setEmail(email);
            setGoogleDriveSession(response.access_token, email, tokenExpiresAt);
            setExpiresAt(tokenExpiresAt);
            setExpired(false);
            setError("");
            setToast({ severity: "success", message: email ? `Connected to Google Drive as ${email}.` : "Connected to Google Drive successfully." });
          } catch (cause) {
            const message = cause instanceof Error ? cause.message : "Unable to verify the connected Google account.";
            setError(message);
            setToast({ severity: "error", message: `Failed to connect to Google Drive: ${message}` });
          } finally {
            setConnecting(false);
          }
        },
      });
    };

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initialize;
    document.head.appendChild(script);
    if (window.google?.accounts.oauth2) initialize();
    return () => { active = false; script.remove(); };
  }, []);

  useEffect(() => {
    if (expiresAt === null) return;
    const remaining = Math.max(0, expiresAt - Date.now());
    const timeoutId = window.setTimeout(() => {
      setExpired(true);
      clearGoogleDriveSession();
    }, remaining);
    return () => window.clearTimeout(timeoutId);
  }, [expiresAt]);

  useEffect(() => {
    const handleSessionStatus = (event: Event) => {
      const detail = (event as CustomEvent<{ connected?: boolean; email?: string }>).detail;
      const connected = detail?.connected === true;
      setEmail(connected ? detail?.email ?? "" : "");
      if (!connected) {
        setToken("");
        setExpiresAt(null);
        setExpired(false);
      }
    };
    window.addEventListener(GOOGLE_DRIVE_STATUS_EVENT, handleSessionStatus);
    return () => window.removeEventListener(GOOGLE_DRIVE_STATUS_EVENT, handleSessionStatus);
  }, []);

  useEffect(() => {
    const disconnect = async () => {
      setDisconnecting(true);
      await Promise.all([
        revokeGoogleDriveSession(),
        new Promise<void>((resolve) => window.setTimeout(resolve, 650)),
      ]);
      setToken("");
      setExpiresAt(null);
      setExpired(false);
      setError("");
      setToast({ severity: "success", message: "Google Drive disconnected successfully." });
      setDisconnecting(false);
    };
    window.addEventListener(GOOGLE_DRIVE_DISCONNECT_EVENT, disconnect);
    return () => window.removeEventListener(GOOGLE_DRIVE_DISCONNECT_EVENT, disconnect);
  }, [token]);

  function connect() {
    if (!CLIENT_ID) {
      const message = "Configure NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_ID in the frontend environment first.";
      setError(message);
      setToast({ severity: "error", message: `Failed to connect to Google Drive: ${message}` });
      return;
    }
    if (!client.current) {
      const message = "Google authorization is still loading. Please try again.";
      setError(message);
      setToast({ severity: "error", message: `Failed to connect to Google Drive: ${message}` });
      return;
    }
    setConnecting(true);
    try {
      client.current.requestAccessToken();
    } catch {
      setConnecting(false);
      const message = "Google authorization could not be started. Please try again.";
      setError(message);
      setToast({ severity: "error", message: `Failed to connect to Google Drive: ${message}` });
    }
  }


  const Container=embedded?"section":Card;
  return <Container aria-label="Google Drive" className={embedded?"flex min-w-0 flex-col gap-3 border-t border-mm-border pt-4 @4xl:border-t-0 @4xl:border-l @4xl:pl-4 @4xl:pt-0":"flex min-w-0 flex-col gap-4 shadow-none"}><div><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="m-0 flex items-center gap-2 text-base font-semibold"><Cloud className="size-5 text-mm-primary"/>Google Drive</h3>{token&&!expired&&<Button variant="ghost" busy={disconnecting} disabled={connecting} onClick={()=>window.dispatchEvent(new Event(GOOGLE_DRIVE_DISCONNECT_EVENT))}><Unplug className="size-4"/>{disconnecting?"Disconnecting…":"Disconnect"}</Button>}</div><p className="mt-2 mb-0 text-sm leading-6 text-mm-muted">Save backups to your own Google Drive or import a backup you saved there.</p><p className="mt-2 mb-0 flex flex-wrap items-center gap-2 text-sm">{token&&!expired?<><span className="rounded-full bg-mm-selected px-2.5 py-1 text-xs font-semibold text-mm-primary">Connected</span>{email&&<span className="min-w-0 break-all text-mm-muted">{email}</span>}</>:<span className="text-xs font-medium text-mm-muted">{connecting?"Connecting…":token?"Session expired":"Not connected"}</span>}</p></div>
    {error&&<div role="alert" className="flex items-center justify-between gap-2 rounded-mm-control bg-mm-danger-surface p-3 text-sm text-mm-danger-text">{error}<button type="button" className="mm-focus border-0 bg-transparent text-mm-danger-text" aria-label="Dismiss error" onClick={()=>setError("")}><X className="size-4"/></button></div>}
    {!token||expired?<Button className="self-start" variant="secondary" busy={connecting} disabled={!ready||disconnecting} onClick={connect}><Cloud className="size-4"/>{connecting?"Connecting to Google…":token?"Reconnect Google Drive":"Connect Google Drive"}</Button>:<PortableGoogleDriveBackup token={token}/>}
    {toast&&<SuccessToast message={toast.message} type={toast.severity} onClose={()=>setToast(null)}/>}
  </Container>;
}

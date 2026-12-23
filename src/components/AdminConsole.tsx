"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Database,
  Download,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash,
  Trophy,
  Users,
} from "lucide-react";
import { playerClasses, type PlayerClassId } from "@/lib/content";
import type { AdminPlayer, AdminPlayersResponse } from "@/lib/api-types";

type Phase = "checking" | "login" | "ready";

const CLASS_IDS: PlayerClassId[] = ["coder", "designer", "explorer"];

function pad(n: number) {
  return Math.max(0, Math.floor(Number(n) || 0))
    .toString()
    .padStart(4, "0");
}

function classOf(id: PlayerClassId) {
  return playerClasses.find((c) => c.id === id) ?? playerClasses[0];
}

function formatWhen(ms: number): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return "—";
  }
}

function isoWhen(ms: number): string {
  try {
    return new Date(ms).toISOString();
  } catch {
    return "";
  }
}

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object") {
      const err = (body as { error?: unknown }).error;
      if (typeof err === "string" && err) return err;
    }
  } catch {
    // non-JSON body
  }
  return fallback;
}

export default function AdminConsole() {
  const [phase, setPhase] = useState<Phase>("checking");
  const [data, setData] = useState<AdminPlayersResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");

  // Login form
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginNotice, setLoginNotice] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const userRef = useRef<HTMLInputElement>(null);

  // Table controls
  const [query, setQuery] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [refreshingAt, setRefreshingAt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  const load = useCallback(async (opts?: { quiet?: boolean }) => {
    if (!opts?.quiet) setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/admin/players", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (res.status === 401) {
        setData(null);
        setPhase("login");
        setLoginNotice("Your session ended. Log in again to continue.");
        return;
      }
      if (!res.ok) {
        throw new Error(
          await readError(res, "Couldn't load registrations. Try again."),
        );
      }
      const body = (await res.json()) as AdminPlayersResponse;
      setData(body);
      setPhase("ready");
      setRefreshingAt(Date.now());
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Couldn't load registrations. Try again.";
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  // First check: are we already signed in?
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/players", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!alive) return;
        if (res.status === 401) {
          setPhase("login");
          return;
        }
        if (!res.ok) {
          setPhase("login");
          setLoginError(
            await readError(res, "Couldn't reach the server. Try again."),
          );
          return;
        }
        const body = (await res.json()) as AdminPlayersResponse;
        if (!alive) return;
        setData(body);
        setRefreshingAt(Date.now());
        setPhase("ready");
      } catch {
        if (!alive) return;
        setPhase("login");
        setLoginError("Couldn't reach the server. Try again.");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (phase === "login" && !loggingIn) {
      const t = window.setTimeout(() => userRef.current?.focus(), 100);
      return () => window.clearTimeout(t);
    }
  }, [phase, loggingIn]);

  // Gentle refresh while the dashboard is open and visible.
  useEffect(() => {
    if (phase !== "ready") return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load({ quiet: true });
    }, 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load({ quiet: true });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [phase, load]);

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loggingIn) return;
    if (!username.trim() || !password) {
      setLoginError("Enter your username and password.");
      return;
    }
    setLoginError("");
    setLoginNotice("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username: username.trim(), password }),
      });
      if (!res.ok) {
        setLoginError(await readError(res, "Wrong username or password."));
        return;
      }
      setPassword("");
      setPhase("checking");
      setLoading(true);
      setLoadError("");
      try {
        const dataRes = await fetch("/api/admin/players", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!dataRes.ok) {
          throw new Error(
            await readError(dataRes, "Couldn't load registrations. Try again."),
          );
        }
        const body = (await dataRes.json()) as AdminPlayersResponse;
        setData(body);
        setRefreshingAt(Date.now());
        setPhase("ready");
      } catch (err) {
        setPhase("ready");
        setData(null);
        setLoadError(
          err instanceof Error && err.message
            ? err.message
            : "Couldn't load registrations. Try again.",
        );
      } finally {
        setLoading(false);
      }
    } catch {
      setLoginError("Couldn't reach the server. Check your connection.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      // even if the request fails, drop the local view
    } finally {
      setLoggingOut(false);
      setData(null);
      setQuery("");
      setConfirmId(null);
      setActionError("");
      setLoadError("");
      setLoginError("");
      setLoginNotice("");
      setPhase("login");
    }
  };

  const handleDelete = async (player: AdminPlayer) => {
    if (deletingId) return;
    setDeletingId(player.id);
    setActionError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/players/${encodeURIComponent(player.id)}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      if (res.status === 401) {
        setData(null);
        setPhase("login");
        setLoginNotice("Your session ended. Log in again to continue.");
        return;
      }
      if (!res.ok) {
        throw new Error(await readError(res, "Couldn't remove that entry."));
      }
      setConfirmId(null);
      setNotice(`${player.name} was removed from the board.`);
      await load({ quiet: true });
    } catch (err) {
      setActionError(
        err instanceof Error && err.message
          ? err.message
          : "Couldn't remove that entry. Try again.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  const players = useMemo(() => {
    const list = data?.players ?? [];
    const q = query.replace(/\s+/g, " ").trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => {
      const label = classOf(p.classId).label.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        label.includes(q) ||
        p.rank.toLowerCase().includes(q)
      );
    });
  }, [data, query]);

  const stats = data?.stats;
  const total = stats?.total ?? 0;
  const storage = data?.storage;

  /* --------------------------------- Views -------------------------------- */

  if (phase === "checking") {
    return (
      <div className="admin-shell">
        <div className="admin-center" role="status" aria-live="polite">
          <LoaderCircle className="admin-spin h-6 w-6" aria-hidden="true" />
          <span className="hud">CHECKING ACCESS…</span>
        </div>
      </div>
    );
  }

  if (phase === "login") {
    return (
      <div className="admin-shell admin-login-shell">
        <div className="admin-aura" aria-hidden="true" />
        <header className="admin-login-top">
          <Link href="/" className="admin-back">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            BACK TO NEXOVATE&apos;27
          </Link>
        </header>

        <main className="admin-login-main">
          <form className="admin-login-card" onSubmit={handleLogin} noValidate>
            <div className="admin-login-badge" aria-hidden="true">
              <LockKeyhole className="h-6 w-6" />
            </div>
            <span className="hud text-accent">ADMIN ACCESS</span>
            <h1>REGISTRATION CONTROL</h1>
            <p className="admin-login-sub">
              Organisers only. Log in to see who claimed an invite and how many
              runs they&apos;ve played.
            </p>

            {loginNotice ? (
              <p className="admin-alert is-info" role="status">
                {loginNotice}
              </p>
            ) : null}

            <div className="admin-field">
              <label className="hud" htmlFor="admin-user">
                USERNAME
              </label>
              <input
                ref={userRef}
                id="admin-user"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                maxLength={120}
                disabled={loggingIn}
              />
            </div>

            <div className="admin-field">
              <label className="hud" htmlFor="admin-pass">
                PASSWORD
              </label>
              <input
                id="admin-pass"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                maxLength={200}
                disabled={loggingIn}
              />
            </div>

            {loginError ? (
              <p className="admin-alert is-error" role="alert">
                {loginError}
              </p>
            ) : null}

            <button
              type="submit"
              className="admin-btn is-primary admin-login-submit"
              disabled={loggingIn}
            >
              {loggingIn ? (
                <>
                  <LoaderCircle className="admin-spin h-4 w-4" aria-hidden="true" />
                  LOGGING IN...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  LOG IN
                </>
              )}
            </button>

            <p className="admin-login-foot">
              <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
              Sessions end automatically after 12 hours.
            </p>
          </form>
        </main>
      </div>
    );
  }

  /* ------------------------------- Dashboard ------------------------------ */

  return (
    <div className="admin-shell admin-dash-shell">
      <div className="admin-aura" aria-hidden="true" />

      <header className="admin-topbar">
        <div className="admin-topbar-in">
          <Link href="/" className="admin-brand" aria-label="Back to NEXOVATE'27 home">
            <span className="admin-brand-mark" aria-hidden="true">
              N
            </span>
            <span className="admin-brand-text">
              <strong>NEXOVATE&apos;27</strong>
              <span className="hud">ADMIN CONSOLE</span>
            </span>
          </Link>
          <div className="admin-topbar-actions">
            <Link href="/" className="admin-btn is-ghost">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>VIEW SITE</span>
            </Link>
            <button
              type="button"
              className="admin-btn is-ghost"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
            >
              {loggingOut ? (
                <LoaderCircle className="admin-spin h-4 w-4" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              <span>LOG OUT</span>
            </button>
          </div>
        </div>
      </header>

      <main className="admin-main">
        <section className="admin-head">
          <div>
            <span className="hud text-accent">WHO GAVE THEIR DETAILS</span>
            <h1>REGISTRATIONS</h1>
            <p>
              Everyone who claimed an invite through the popup on NEXOVATE&apos;27.
              Emails are stored here only — the public scoreboard just shows
              name, class and best run.
            </p>
          </div>
          <div className="admin-head-actions">
            <button
              type="button"
              className="admin-btn is-ghost"
              onClick={() => void load()}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "admin-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{loading ? "REFRESHING…" : "REFRESH"}</span>
            </button>
            <a
              href="/api/admin/export"
              className="admin-btn is-primary"
              download
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>EXPORT CSV</span>
            </a>
          </div>
        </section>

        {storage === "file" ? (
          <div className="admin-banner is-warn" role="status">
            <Database className="h-4 w-4" aria-hidden="true" />
            <div>
              <strong>Local file storage is active.</strong>
              <p>
                <code>DATABASE_URL</code> isn&apos;t set, so registrations are
                written to a JSON file on this machine. Add your Postgres
                (Supabase) connection string to <code>.env.local</code> before
                publishing so every visitor shares the same board.
              </p>
            </div>
          </div>
        ) : storage === "postgres" ? (
          <div className="admin-banner is-ok" role="status">
            <Database className="h-4 w-4" aria-hidden="true" />
            <div>
              <strong>Shared Postgres storage is live.</strong>
              <p>
                Registrations and scores are synced through <code>DATABASE_URL</code>.
              </p>
            </div>
          </div>
        ) : null}

        {loadError ? (
          <div className="admin-alert is-error admin-alert-wide" role="alert">
            <span>{loadError}</span>
            <button
              type="button"
              className="admin-btn is-ghost is-small"
              onClick={() => void load()}
            >
              TRY AGAIN
            </button>
          </div>
        ) : null}

        {notice ? (
          <div className="admin-alert is-success admin-alert-wide" role="status">
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>{notice}</span>
            <button
              type="button"
              className="admin-alert-x"
              onClick={() => setNotice("")}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        ) : null}

        {actionError ? (
          <div className="admin-alert is-error admin-alert-wide" role="alert">
            <span>{actionError}</span>
            <button
              type="button"
              className="admin-alert-x"
              onClick={() => setActionError("")}
              aria-label="Dismiss error"
            >
              ×
            </button>
          </div>
        ) : null}

        {/* Stats */}
        <section className="admin-stats" aria-label="Registration summary">
          <article className="admin-stat is-hero">
            <div className="admin-stat-top">
              <span className="hud">PEOPLE WHO GAVE DETAILS</span>
              <span className="admin-stat-icon" aria-hidden="true">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <strong className="admin-stat-num" id="admin-total">
              {total}
            </strong>
            <span className="admin-stat-foot">
              {total === 1 ? "1 registration" : `${total} registrations`} saved
              on the shared board
            </span>
          </article>

          <article className="admin-stat">
            <div className="admin-stat-top">
              <span className="hud">WITH A SCORE</span>
              <span className="admin-stat-icon" aria-hidden="true">
                <Check className="h-4 w-4" />
              </span>
            </div>
            <strong className="admin-stat-num">
              {stats?.withScores ?? 0}
            </strong>
            <span className="admin-stat-foot">
              {total > 0
                ? `${Math.round(((stats?.withScores ?? 0) / total) * 100)}% played NEX CATCH`
                : "No one yet"}
            </span>
          </article>

          <article className="admin-stat">
            <div className="admin-stat-top">
              <span className="hud">TOTAL RUNS</span>
              <span className="admin-stat-icon" aria-hidden="true">
                <RefreshCw className="h-4 w-4" />
              </span>
            </div>
            <strong className="admin-stat-num">{stats?.totalRuns ?? 0}</strong>
            <span className="admin-stat-foot">Rounds finished by registered players</span>
          </article>

          <article className="admin-stat">
            <div className="admin-stat-top">
              <span className="hud">TOP SCORE</span>
              <span className="admin-stat-icon" aria-hidden="true">
                <Trophy className="h-4 w-4" />
              </span>
            </div>
            <strong className="admin-stat-num">{pad(stats?.topScore ?? 0)}</strong>
            <span className="admin-stat-foot">Best registered run so far</span>
          </article>
        </section>

        <section className="admin-classes" aria-label="Players by class">
          <span className="hud">BY PLAYER CLASS</span>
          <div className="admin-class-list">
            {CLASS_IDS.map((id) => {
              const c = classOf(id);
              const count = stats?.byClass?.[id] ?? 0;
              return (
                <span
                  key={id}
                  className="admin-class-pill"
                  style={
                    {
                      "--pill-accent": c.accent,
                      "--pill-rgb": c.accentRgb,
                    } as CSSProperties
                  }
                >
                  <i aria-hidden="true" />
                  {c.label}
                  <strong>{count}</strong>
                </span>
              );
            })}
          </div>
          {refreshingAt ? (
            <span className="admin-updated">
              Updated{" "}
              {new Intl.DateTimeFormat("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              }).format(new Date(refreshingAt))}
            </span>
          ) : null}
        </section>

        {/* Players table */}
        <section className="admin-panel" aria-label="People who gave their details">
          <div className="admin-panel-head">
            <div>
              <span className="hud">ALL ENTRIES</span>
              <h2>
                {total === 0
                  ? "NO REGISTRATIONS YET"
                  : `${total} ${total === 1 ? "PLAYER" : "PLAYERS"}`}
              </h2>
            </div>
            <label className="admin-search">
              <Search className="h-4 w-4" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, email, ID or class"
                aria-label="Search registrations"
              />
              <span className="admin-search-count" aria-live="polite">
                {players.length}/{total}
              </span>
            </label>
          </div>

          {total === 0 && !loading ? (
            <div className="admin-empty">
              <div className="admin-empty-icon" aria-hidden="true">
                <Users className="h-7 w-7" />
              </div>
              <h3>NO ONE HAS CLAIMED AN INVITE YET</h3>
              <p>
                When a visitor adds their name and email in the invite popup,
                they show up here with their player ID, class, email and best
                NEX CATCH run.
              </p>
              <Link href="/#arcade" className="admin-btn is-primary">
                OPEN THE SITE
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/admin" className="admin-btn is-ghost">
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                CHECK AGAIN
              </Link>
            </div>
          ) : players.length === 0 ? (
            <div className="admin-empty is-compact">
              <h3>NO MATCHES</h3>
              <p>
                Nobody matches &ldquo;{query.trim()}&rdquo;. Try a different
                name, email or player ID.
              </p>
              <button
                type="button"
                className="admin-btn is-ghost"
                onClick={() => setQuery("")}
              >
                CLEAR SEARCH
              </button>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Player</th>
                    <th scope="col">Email</th>
                    <th scope="col">Class</th>
                    <th scope="col">Best score</th>
                    <th scope="col">Runs</th>
                    <th scope="col">Registered</th>
                    <th scope="col">Last played</th>
                    <th scope="col">
                      <span className="admin-th-action">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((p) => {
                    const c = classOf(p.classId);
                    const confirming = confirmId === p.id;
                    const busy = deletingId === p.id;
                    return (
                      <tr
                        key={p.id}
                        className={busy ? "is-busy" : ""}
                        style={
                          {
                            "--row-accent": c.accent,
                            "--row-rgb": c.accentRgb,
                          } as CSSProperties
                        }
                      >
                        <td data-label="Player">
                          <span className="admin-player">
                            <strong>{p.name}</strong>
                            <code>{p.id}</code>
                          </span>
                        </td>
                        <td data-label="Email">
                          <a className="admin-email" href={`mailto:${p.email}`}>
                            {p.email}
                          </a>
                        </td>
                        <td data-label="Class">
                          <span className="admin-class-pill is-static">
                            <i aria-hidden="true" />
                            {c.label}
                          </span>
                        </td>
                        <td data-label="Best score">
                          <span className="admin-score-cell">
                            <strong className="admin-score">
                              {pad(p.score)}
                            </strong>
                            {p.runs > 0 ? (
                              <span className="admin-rank-tag">{p.rank}</span>
                            ) : (
                              <span className="admin-rank-tag is-none">
                                NO RUN
                              </span>
                            )}
                          </span>
                        </td>
                        <td data-label="Runs">
                          <span className="admin-num">{p.runs}</span>
                        </td>
                        <td data-label="Registered">
                          <time
                            className="admin-time"
                            dateTime={isoWhen(p.createdAt)}
                            title={isoWhen(p.createdAt)}
                          >
                            {formatWhen(p.createdAt)}
                          </time>
                        </td>
                        <td data-label="Last played">
                          {p.runs > 0 ? (
                            <time
                              className="admin-time"
                              dateTime={isoWhen(p.lastRunAt)}
                              title={isoWhen(p.lastRunAt)}
                            >
                              {formatWhen(p.lastRunAt)}
                            </time>
                          ) : (
                            <span className="admin-time is-muted">—</span>
                          )}
                        </td>
                        <td data-label="Remove" className="admin-actions-cell">
                          {confirming ? (
                            <span
                              className="admin-confirm"
                              role="group"
                              aria-label={`Remove ${p.name}?`}
                            >
                              <button
                                type="button"
                                className="admin-btn is-danger is-small"
                                onClick={() => void handleDelete(p)}
                                disabled={busy}
                                autoFocus
                              >
                                {busy ? (
                                  <LoaderCircle
                                    className="admin-spin h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Trash className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                {busy ? "REMOVING…" : "REMOVE"}
                              </button>
                              <button
                                type="button"
                                className="admin-btn is-ghost is-small"
                                onClick={() => setConfirmId(null)}
                                disabled={busy}
                              >
                                KEEP
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => {
                                setActionError("");
                                setNotice("");
                                setConfirmId(p.id);
                              }}
                              disabled={Boolean(deletingId)}
                              aria-label={`Remove ${p.name} (${p.id})`}
                              title="Remove entry"
                            >
                              <Trash className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="admin-panel-foot">
            <span>
              Removing an entry deletes the player and their score from the
              shared board. It can&apos;t be undone.
            </span>
            <a href="/api/admin/export" className="admin-text-link" download>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              DOWNLOAD ALL AS CSV
            </a>
          </div>
        </section>

        <p className="admin-foot-note">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Admin data is served only to signed-in sessions. Public visitors see
          the top 10 names, classes and scores — never emails.
        </p>
      </main>
    </div>
  );
}

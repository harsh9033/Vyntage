"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { UserRound } from "lucide-react";
import { apiFetch } from "@/lib/api";

type AccountUser = {
  id: string;
  username: string;
  displayName: string | null;
  email: string;
  phone: string | null;
};

export function AccountMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AccountUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    apiFetch<{ user: AccountUser }>("/api/auth/me")
      .then(({ user }) => { if (alive) setUser(user); })
      .catch(() => { if (alive) setUser(null); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [pathname]);

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  const displayName = user?.displayName || user?.username || "Account";

  return (
    <div className="account-menu">
      <button
        className="account-menu-trigger"
        type="button"
        aria-label={user ? `Account menu for ${displayName}` : "Open account menu"}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="account-avatar">{user ? displayName.slice(0, 1).toUpperCase() : <UserRound size={19} />}</span>
        <span className="account-trigger-label">{loading ? "Account" : user ? displayName : "Account"}</span>
      </button>
      {open && (
        <div className="account-menu-panel">
          {loading ? <p className="muted">Loading account…</p> : user ? (
            <>
              <div className="account-menu-user">
                <strong>{displayName}</strong>
                <span>{user.email}</span>
                {user.phone && <span>{user.phone}</span>}
              </div>
              <Link href="/account" onClick={() => setOpen(false)}>Account details</Link>
              <Link href="/orders" onClick={() => setOpen(false)}>Orders & tracking</Link>
              <Link href="/cart" onClick={() => setOpen(false)}>Cart</Link>
              <Link href="/account/addresses" onClick={() => setOpen(false)}>Saved addresses</Link>
              <Link href="/saved" onClick={() => setOpen(false)}>Saved items</Link>
              <button type="button" className="account-menu-logout" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <p className="account-menu-prompt">Log in to manage orders, addresses, and saved items.</p>
              <Link href="/login" onClick={() => setOpen(false)}>Log in</Link>
              <Link href="/register" onClick={() => setOpen(false)}>Join Vyntage</Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

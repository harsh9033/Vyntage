"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type SessionUser = { id: string; username: string; email: string };
export function Navbar() {
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    apiFetch<{user: SessionUser}>("/api/auth/me").then(({user}) => { if (alive) setUser(user); }).catch(() => { if (alive) setUser(null); }).finally(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, [pathname]);

  return <nav aria-label="Main navigation" className="main-nav">
    <Link href="/">Browse</Link>
    {ready && (user ? <>
      <Link href="/sell">+ Sell</Link>
      <Link href="/saved">Saved</Link>
      <Link href="/cart">Cart</Link>
      <Link href="/account">Account</Link>
    </> : <>
      <Link href="/login">Login</Link>
      <Link className="nav-create-account" href="/register">Create Account</Link>
    </>)}
  </nav>;
}

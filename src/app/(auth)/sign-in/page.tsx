"use client";

import { useSignIn } from "@clerk/nextjs/legacy";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Shield, ArrowLeft } from "lucide-react";

/**
 * Pixel-identical custom login UI (preserving src/routes/auth.tsx)
 * powered by Clerk's Headless / Custom Flow API on the Free Tier.
 */
export default function SignInPage() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setBusy(true);
    try {
      const result = await signIn.create({
        identifier: email,
        password,
      });

      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
        router.push("/dashboard");
      } else {
        toast.error(
          "Additional verification required. Please contact administrator.",
        );
      }
    } catch (err: unknown) {
      const clerkErr = err as { errors?: Array<{ longMessage?: string }> };
      toast.error(
        clerkErr.errors?.[0]?.longMessage || "Invalid email or password.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setBusy(true);
    try {
      await signIn.create({
        strategy: "reset_password_email_code",
        identifier: email,
      });
      toast.success("Reset link sent. Check your email.");
      setMode("signin");
    } catch (err: unknown) {
      const clerkErr = err as { errors?: Array<{ longMessage?: string }> };
      toast.error(
        clerkErr.errors?.[0]?.longMessage || "Unable to send reset code.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between p-12 bg-sidebar text-sidebar-foreground">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-md bg-sidebar-primary text-sidebar-primary-foreground grid place-items-center font-bold">
            IB
          </div>
          <div className="font-semibold text-lg">InsureBroker</div>
        </div>
        <div>
          <h2 className="text-3xl font-semibold leading-tight">
            Insurance brokerage,
            <br />
            built for Pakistan.
          </h2>
          <p className="mt-4 text-sidebar-foreground/70 max-w-md">
            Clients, deals, pipeline, renewals, documents, income — one platform
            for your entire team.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-3 text-sm">
            {[
              "Pipeline",
              "Commissions",
              "Renewals",
              "Documents",
              "Income",
              "Analytics",
            ].map((t) => (
              <div
                key={t}
                className="rounded-md bg-sidebar-accent/60 px-3 py-2 text-sidebar-accent-foreground"
              >
                {t}
              </div>
            ))}
          </div>
        </div>
        <div className="text-xs text-sidebar-foreground/60 flex items-center gap-2">
          <Shield className="w-3.5 h-3.5" /> Role-based access · Encrypted at
          rest · Admin-provisioned accounts
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          {mode === "signin" ? (
            <>
              <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Use the credentials provided by your administrator.
              </p>
              <form onSubmit={handleSignIn} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Work email</Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <button
                      type="button"
                      onClick={() => setMode("forgot")}
                      className="text-xs text-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Signing in..." : "Sign in"}
                </Button>
              </form>
            </>
          ) : (
            <>
              <button
                onClick={() => setMode("signin")}
                className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-4"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
              </button>
              <h1 className="text-2xl font-semibold tracking-tight">
                Reset password
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Enter your work email and we&apos;ll send a reset link.
              </p>
              <form onSubmit={handleForgot} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email">Work email</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Sending..." : "Send reset link"}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

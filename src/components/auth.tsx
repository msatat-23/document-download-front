"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight,
  Check,
  FileText,
  LockKeyhole,
  ShieldCheck,
  Layers3,
  Eye,
  EyeOff,
} from "lucide-react";
import { apiJSON } from "@/lib/api";
import type { User } from "@/lib/types";
import { useSession } from "./providers";
import { Button, ErrorBox } from "./ui";
const schema = z.object({
  username: z.string().optional(),
  email: z.email("Enter a valid email address.").max(254),
  password: z.string().min(8, "Use at least 8 characters.").max(128),
});
export function Brand() {
  return (
    <div className="brand">
      <span className="brand-symbol">
        <Layers3 size={22} />
      </span>
      folio<span className="brand-dot">.</span>
    </div>
  );
}
export function Auth() {
  const [register, setRegister] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const session = useSession();
  const {
    register: field,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  const submit = handleSubmit(async (values) => {
    setError(null);
    if (register && values.password !== confirmation) {
      setError(new Error("Passwords do not match."));
      return;
    }
    const username = values.username?.trim().toLowerCase() ?? "";
    if (register && !/^[a-z0-9_]{3,32}$/.test(username)) {
      setError(
        new Error(
          "Choose a username with 3-32 letters, digits or underscores.",
        ),
      );
      return;
    }
    try {
      session.login(
        await apiJSON<User>(register ? "/auth/register" : "/auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: values.email,
            password: values.password,
            ...(register ? { username } : {}),
          }),
        }),
      );
    } catch (e) {
      setError(e as Error);
    }
  });
  function changeMode(value: boolean) {
    setRegister(value);
    setError(null);
  }
  return (
    <main className="auth">
      <section className="auth-form-side">
        <div className="auth-top">
          <Brand />
          <span className="auth-product-label">DOCUMENT WORKSPACE</span>
        </div>
        <div className="auth-form">
          <div className="auth-mode" aria-label="Account access">
            <button
              type="button"
              aria-pressed={!register}
              onClick={() => changeMode(false)}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={register}
              onClick={() => changeMode(true)}
            >
              Create account
            </button>
          </div>
          <div className="auth-heading">
            <span className="eyebrow">
              {register ? "YOUR NEXT CHAPTER" : "WELCOME TO FOLIO"}
            </span>
            <h1>
              {register ? "A better place for your work." : "Welcome back."}
            </h1>
            <p className="muted">
              {register
                ? "Create your account to organize and share documents with confidence."
                : "Your files and documents shared with you, in one calm space."}
            </p>
          </div>
          <form onSubmit={submit} autoComplete="off">
            {register && (
              <label>
                Username
                <input
                  autoComplete="username"
                  placeholder="alex_morgan"
                  maxLength={32}
                  minLength={3}
                  pattern="[A-Za-z0-9_]{3,32}"
                  required
                  {...field("username")}
                />
                <span className="field-hint">
                  People can find you by this name. Use letters, digits or
                  underscores.
                </span>
              </label>
            )}
            <label>
              Email address
              <input
                type="email"
                autoComplete="off"
                placeholder="name@company.com"
                maxLength={254}
                {...field("email")}
              />
              {errors.email && (
                <small className="field-error">{errors.email.message}</small>
              )}
            </label>
            <div className="password-field">
              <label htmlFor="password">Password</label>
              <div className="password-input">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Enter your password"
                  maxLength={128}
                  {...field("password")}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && (
                <small className="field-error">{errors.password.message}</small>
              )}
              {register && <p className="helper">Use 8–128 characters.</p>}
            </div>
            {register && (
              <label>
                Confirm password
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                  required
                  maxLength={128}
                />
              </label>
            )}
            <ErrorBox error={error} />
            <Button busy={isSubmitting} type="submit" className="full">
              {register ? "Create your account" : "Sign in to workspace"}
              <ArrowRight size={18} />
            </Button>
          </form>
          <div className="auth-assurance">
            <LockKeyhole size={15} />
            <span>Private documents. Access you control.</span>
          </div>
        </div>
        <footer className="auth-bottom">
          <span>© {new Date().getFullYear()} Folio</span>
          <span>
            <span className="live-dot" /> Built for focused work
          </span>
        </footer>
      </section>
      <section className="auth-story">
        <div className="auth-story-top">
          <span className="story-kicker">
            <span className="live-dot" /> THE DOCUMENT WORKSPACE
          </span>
          <Layers3 size={24} />
        </div>
        <div className="auth-story-content">
          <span className="eyebrow light">
            ORGANIZED BY YOU. SHARED ON YOUR TERMS.
          </span>
          <h2>
            Your work, together.
            <br />
            <em>On your terms.</em>
          </h2>
          <p>
            A considered space for your files, with precise control over how
            your work is shared.
          </p>
          <div className="access-illustration" aria-hidden="true">
            <div className="illustration-top">
              <span className="illustration-file">
                <FileText size={23} />
              </span>
              <div>
                <strong>Project proposal.pdf</strong>
                <span>Your document, ready to share</span>
              </div>
              <span className="illustration-menu">•••</span>
            </div>
            <div className="illustration-section">
              <span>MANAGE ACCESS</span>
              <LockKeyhole size={13} />
            </div>
            <div className="illustration-person">
              <span className="illustration-avatar">Y</span>
              <div>
                <strong>You</strong>
                <span>Document owner</span>
              </div>
              <span className="illustration-permission">Full access</span>
            </div>
            <div className="illustration-person">
              <span className="illustration-avatar secondary-avatar">
                <Layers3 size={15} />
              </span>
              <div>
                <strong>Selected people</strong>
                <span>Invited by username</span>
              </div>
              <span className="illustration-permission">
                Can view <Check size={12} />
              </span>
            </div>
            <div className="illustration-footer">
              <ShieldCheck size={15} />
              <span>Private until shared. Access you control.</span>
            </div>
            <div className="illustration-floating">
              <span>
                <Check size={14} />
              </span>
              People or public links. Your choice.
            </div>
          </div>
        </div>
        <div className="auth-story-footer">
          <div>
            <span>01</span>Keep it organized
          </div>
          <div>
            <span>02</span>Share with control
          </div>
          <div>
            <span>03</span>Move work forward
          </div>
        </div>
      </section>
    </main>
  );
}

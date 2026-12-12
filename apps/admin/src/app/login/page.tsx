import { loginAction } from "../actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <main className="login"><form action={loginAction}><p className="eyebrow">Steve's Photos / editorial access</p><h1>Sign in</h1><label>Username<input name="username" autoComplete="username" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label>{error && <p className="formError">{error === "rate-limited" ? "Too many failed attempts. Try again in 15 minutes." : "The credentials were not accepted."}</p>}<button type="submit">Enter workspace</button></form></main>;
}
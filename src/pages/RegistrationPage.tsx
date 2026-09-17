import {AuthCard, AuthShell, Brand, Button} from "@jannes64/ui";
import {type FormEvent, useEffect, useState} from "react";
import {useNavigate, useParams} from "react-router-dom";
import {getRegistrationRequest, logout, register} from "../services/authService.ts";

export default function RegistrationPage() {

  const {token} = useParams<{token: string}>()

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm_password, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [checking, setChecking] = useState(true);
  const [isTokenValid, setTokenValid] = useState(false);
  const navigate = useNavigate();

  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if(!token) {
      setChecking(false)
      return;
    }
    setChecking(true)
    getRegistrationRequest(token).then((valid) => {
      setTokenValid(valid)
      setChecking(false)
    })
  }, [token])



  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true);
    setError(null);
    try {
      if(!token) return;
      if(password !== confirm_password) {
        setError("Passwords do not match");
        return;
      }
      await register(token, username, password)
      setSubmitted(true)
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  if(submitted) return (
    <AuthShell>
      <AuthCard>
        <Brand>Mail</Brand>
        <div style={{ textAlign: "center" }}>
          <h1>Your account has been created!</h1>
          <p>You can now log in to your account.</p>
          <Button variant="primary" onClick={async () => {
            await logout();
            navigate("/login");
          }}>
            Go to login
          </Button>
        </div>
      </AuthCard>
    </AuthShell>
  )

  return (
  <AuthShell>
    <AuthCard>
      <Brand>Mail</Brand>
      <div style={{ textAlign: "center" }}>
        <h1>Create your account</h1>
        {checking && (
          <p>Checking registration request...</p>
        )}
        {!isTokenValid && !checking && (
          <p>Registration request is invalid</p>
        )}
        {isTokenValid && !checking && (
          <form onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <input
              type="password"
              placeholder="Confirm Password"
              value={confirm_password}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <Button variant="primary" type="submit" disabled={submitting}>
              {submitting ? "Creating your account..." : "Create account"}
            </Button>
          </form>
        )}
        {/*{isSupported && hasSavedCredentials && (*/}
        {/*    <Button onClick={handleBiometricLogin} disabled={submitting}>*/}
        {/*        Log in with biometrics*/}
        {/*    </Button>*/}
        {/*)}*/}
        {error && <p className="error-text">{error}</p>}
      </div>
    </AuthCard>
  </AuthShell>
  );
}

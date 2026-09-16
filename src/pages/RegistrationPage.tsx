import {AuthCard, AuthShell, Brand, Button} from "@jannes64/ui";
import {type FormEvent, useState} from "react";
import {useNavigate} from "react-router-dom";

export default function RegistrationPage() {

  const [password, setPassword] = useState("");
  const [confirm_password, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();



  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true);
    setError(null);
    try {
      navigate("/")
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
  <AuthShell>
    <AuthCard>
      <Brand>Mail</Brand>
      <h1>Create your account</h1>
      <form onSubmit={handleSubmit}>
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
      {/*{isSupported && hasSavedCredentials && (*/}
      {/*    <Button onClick={handleBiometricLogin} disabled={submitting}>*/}
      {/*        Log in with biometrics*/}
      {/*    </Button>*/}
      {/*)}*/}
      {error && <p className="error-text">{error}</p>}
    </AuthCard>
  </AuthShell>
  );
}

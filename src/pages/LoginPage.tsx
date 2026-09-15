import {AuthCard, AuthShell, Brand, Button} from "@jannes64/ui";
import {type FormEvent, useState} from "react";
import {login} from "../services/authService"
import {useNavigate} from "react-router-dom";

export default function LoginPage() {

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const navigate = useNavigate();

    async function handleSubmit(e: FormEvent) {
        e.preventDefault()
        setSubmitting(true);
        setError(null);
        try {
            await login(username, password);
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
                <h1>Log in</h1>
                <form onSubmit={handleSubmit}>
                    <input
                        placeholder="Username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        autoFocus
                    />
                    <input
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    <Button variant="primary" type="submit" disabled={submitting}>
                        {submitting ? "Logging in..." : "Log in"}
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

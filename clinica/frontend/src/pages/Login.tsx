import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Field, Input, Notice } from '@/components/ui/field';
import { login } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function Login() {
  const { session, signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  if (session) return <Navigate to="/painel" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      signIn(await login(email, password));
      navigate('/painel', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-6 py-14 md:py-20">
      <h1 className="mb-3 text-3xl font-semibold uppercase tracking-wide">Colaboradoras</h1>
      <p className="mb-8 font-light text-muted-foreground">Veja as suas marcações e defina as horas em que atende.</p>
      <form onSubmit={submit} className="bg-card p-6 md:p-8">
        <Field label="Email">
          <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Palavra-passe">
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>
        {error && <Notice>{error}</Notice>}
        <Button type="submit" className="w-full" disabled={sending}>
          {sending ? 'A entrar…' : 'Entrar'}
        </Button>
      </form>
    </div>
  );
}

import { lazy, Suspense } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import AccountLayout from '../components/AccountLayout.jsx';
import FormMessage from '../components/FormMessage.jsx';
import PasswordField from '../components/PasswordField.jsx';
import TextField from '../components/TextField.jsx';
import { useSession } from '../helpers/session.js';
import { useForm } from '../helpers/useForm.js';
import { usePageTitle } from '../helpers/usePageTitle.js';

// Sample logins, only with the sample data. The switch itself is explained in src/api/request.js.
const SampleLogins = import.meta.env.MODE === 'mock' ? lazy(() => import('../mock/SampleLogins.jsx')) : null;

export default function SignInPage() {
  usePageTitle('Sign in');
  const { user, signIn } = useSession();
  const location = useLocation();
  const form = useForm({ email: '', password: '' }, ({ email, password }) => signIn(email, password));
  const wrongLogin = form.failure?.code === 'wrong_login';

  if (user) return <Navigate to={location.state?.from ?? '/incidents'} replace />;

  return (
    <AccountLayout title="Sign in">
      <form className="form" ref={form.formRef} onSubmit={form.submit} noValidate>
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          {...form.field('email')}
          aria-invalid={wrongLogin}
        />
        <PasswordField autoComplete="current-password" {...form.field('password')} aria-invalid={wrongLogin} />
        <FormMessage>{form.failure?.message}</FormMessage>
        <button type="submit" className="button button-primary button-large" disabled={form.saving}>
          Sign in
        </button>
      </form>
      <p className="quiet">
        New here?{' '}
        <Link className="link" to="/register">
          Create an account
        </Link>
      </p>
      {SampleLogins && (
        <Suspense fallback={null}>
          <SampleLogins />
        </Suspense>
      )}
    </AccountLayout>
  );
}

import { Link, Navigate } from 'react-router';
import AccountLayout from '../components/AccountLayout.jsx';
import FormMessage from '../components/FormMessage.jsx';
import PasswordField from '../components/PasswordField.jsx';
import TextField from '../components/TextField.jsx';
import { useSession } from '../helpers/session.js';
import { useToast } from '../helpers/toast.js';
import { useForm } from '../helpers/useForm.js';
import { usePageTitle } from '../helpers/usePageTitle.js';

export default function RegisterPage() {
  usePageTitle('Create your account');
  const { user, signUp } = useSession();
  const showToast = useToast();
  const form = useForm({ name: '', email: '', password: '' }, async (details) => {
    await signUp(details);
    showToast('Account created');
  });

  if (user) return <Navigate to="/incidents" replace />;

  return (
    <AccountLayout title="Create your account">
      <form className="form" ref={form.formRef} onSubmit={form.submit} noValidate>
        <TextField label="Name" autoComplete="name" maxLength={60} {...form.field('name')} />
        <TextField label="Work email" type="email" autoComplete="email" placeholder="name@example.com" {...form.field('email')} />
        <PasswordField hint="8 characters or more" autoComplete="new-password" {...form.field('password')} />
        <FormMessage>{form.failure?.message}</FormMessage>
        <button type="submit" className="button button-primary button-large" disabled={form.saving}>
          Create account
        </button>
      </form>
      <p className="quiet">
        Already have an account?{' '}
        <Link className="link" to="/signin">
          Sign in
        </Link>
      </p>
    </AccountLayout>
  );
}

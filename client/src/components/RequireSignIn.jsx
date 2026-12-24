import { Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from '../helpers/session.js';

// Sends people who aren't signed in to the sign-in page, and remembers where they were going.
export default function RequireSignIn() {
  const { user } = useSession();
  const location = useLocation();
  if (!user) return <Navigate to="/signin" state={{ from: location }} replace />;
  return <Outlet />;
}

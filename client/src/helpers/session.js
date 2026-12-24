import { createContext, useContext } from 'react';

export const SessionContext = createContext(null);

// { user, ended, signInCount, signIn, signUp, signOut }
export const useSession = () => useContext(SessionContext);

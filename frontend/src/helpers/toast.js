import { createContext, useContext } from 'react';

export const ToastContext = createContext(null);

// Returns showToast(message)
export const useToast = () => useContext(ToastContext);

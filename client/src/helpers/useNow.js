import { useEffect, useState } from 'react';

// The current time, updated twice a minute, so "Running 20 min" keeps counting.
// It also updates when `data` changes, so "now" is never earlier than something that just happened.
export function useNow(data) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [data]);
  return now;
}

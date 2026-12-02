import { useEffect, useState } from 'react';

/** Short fake loading state so skeletons can be shown (replace with real data-fetching later). */
export default function usePageLoading(ms = 650) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setLoading(false), ms);
    return () => clearTimeout(id);
  }, [ms]);
  return loading;
}

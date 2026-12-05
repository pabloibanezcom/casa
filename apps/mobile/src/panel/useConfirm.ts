import { useEffect, useState } from "react";

const CONFIRM_MS = 4000;

/** Anything that lets someone in needs a second tap within 4 s. */
export function useConfirm() {
  const [armed, setArmed] = useState<string | null>(null);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(null), CONFIRM_MS);
    return () => clearTimeout(id);
  }, [armed]);

  const confirm = (key: string, run: () => void) => () => {
    if (armed !== key) return setArmed(key);
    setArmed(null);
    run();
  };
  return { armed, confirm };
}

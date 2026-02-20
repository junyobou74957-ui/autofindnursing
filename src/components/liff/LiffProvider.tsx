"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type Liff from "@line/liff";

interface LiffContextValue {
  liff: typeof Liff | null;
  isReady: boolean;
  isLoggedIn: boolean;
  userId: string | null;
  error: string | null;
}

const LiffContext = createContext<LiffContextValue>({
  liff: null,
  isReady: false,
  isLoggedIn: false,
  userId: null,
  error: null,
});

export function useLiff() {
  return useContext(LiffContext);
}

interface LiffProviderProps {
  children: React.ReactNode;
  liffId: string;
}

export function LiffProvider({ children, liffId }: LiffProviderProps) {
  const [state, setState] = useState<LiffContextValue>({
    liff: null,
    isReady: false,
    isLoggedIn: false,
    userId: null,
    error: null,
  });

  useEffect(() => {
    const initLiff = async () => {
      try {
        const liff = (await import("@line/liff")).default;
        await liff.init({ liffId });

        let userId: string | null = null;
        if (liff.isLoggedIn()) {
          const profile = await liff.getProfile();
          userId = profile.userId;
        } else {
          // LINEアプリ内でない場合はログイン
          liff.login();
        }

        setState({
          liff,
          isReady: true,
          isLoggedIn: liff.isLoggedIn(),
          userId,
          error: null,
        });
      } catch (err) {
        console.error("LIFF initialization error:", err);
        setState((prev) => ({
          ...prev,
          isReady: true,
          error: "LIFFの初期化に失敗しました",
        }));
      }
    };

    initLiff();
  }, [liffId]);

  return (
    <LiffContext.Provider value={state}>{children}</LiffContext.Provider>
  );
}

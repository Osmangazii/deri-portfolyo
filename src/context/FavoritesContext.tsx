"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import {
  getFavoriteIdsAction,
  mergeFavoritesAction,
  toggleFavoriteAction,
} from "@/app/hesabim/actions";
import { useCustomer } from "@/context/CustomerContext";

const GUEST_STORAGE_KEY = "arternative_guest_favorites";

type FavoritesState = {
  /** Bu favori kümesinin ait olduğu müşteri (misafirde null). */
  customerId: string | null;
  ids: Set<string>;
};

const EMPTY_IDS: Set<string> = new Set();

function readGuestFavorites(): string[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}

function writeGuestFavorites(ids: string[]): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // localStorage erişilemez — sessizce yut
  }
}

function clearGuestFavorites(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(GUEST_STORAGE_KEY);
  } catch {
    // sessizce yut
  }
}

type FavoritesContextValue = {
  favoriteIds: Set<string>;
  isFavorite: (productId: string) => boolean;
  toggleFavorite: (productId: string) => Promise<void>;
};

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { customer, isLoading } = useCustomer();
  const [state, setState] = useState<FavoritesState>({
    customerId: null,
    ids: new Set(),
  });
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const promptTimer = useRef<number | null>(null);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Misafir: localStorage'dan yükle. Girişli: misafir favorilerini birleştir + DB'den yükle.
  useEffect(() => {
    if (isLoading) {
      return;
    }

    if (!customer) {
      const stored = readGuestFavorites();
      // Senkron setState'ten kaçınmak için mikrotask'a al
      queueMicrotask(() => setState({ customerId: null, ids: new Set(stored) }));
      return;
    }

    let cancelled = false;
    const guestIds =
      stateRef.current.customerId === null ? [...stateRef.current.ids] : [];
    const request =
      guestIds.length > 0
        ? mergeFavoritesAction(guestIds)
        : getFavoriteIdsAction();

    request
      .then((ids) => {
        if (cancelled) {
          return;
        }
        setState({ customerId: customer.id, ids: new Set(ids) });
        if (guestIds.length > 0) {
          clearGuestFavorites();
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ customerId: customer.id, ids: new Set() });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [customer, isLoading]);

  // Aktif kümeyi türet: müşteriye ait state yoksa boş, misafirde yerel state.
  const favoriteIds = customer
    ? state.customerId === customer.id
      ? state.ids
      : EMPTY_IDS
    : state.customerId === null
      ? state.ids
      : EMPTY_IDS;

  const isFavorite = useCallback(
    (productId: string) => favoriteIds.has(productId),
    [favoriteIds],
  );

  const toggleFavorite = useCallback(
    async (productId: string) => {
      const wasFavorite = favoriteIds.has(productId);
      const nextIds = new Set(favoriteIds);
      if (wasFavorite) {
        nextIds.delete(productId);
      } else {
        nextIds.add(productId);
      }

      // İyimser güncelleme — header rozeti ve kalpler anında güncellenir
      setState({ customerId: customer?.id ?? null, ids: nextIds });

      // Misafir: localStorage'a yaz (girişte Turso'ya birleştirilecek)
      if (!customer) {
        writeGuestFavorites([...nextIds]);
        // Giriş yapmaya teşvik eden nazik bir uyarı göster
        setShowLoginPrompt(true);
        if (promptTimer.current !== null) {
          window.clearTimeout(promptTimer.current);
        }
        promptTimer.current = window.setTimeout(() => {
          setShowLoginPrompt(false);
          promptTimer.current = null;
        }, 6000);
        return;
      }

      try {
        const result = await toggleFavoriteAction(productId);
        setState((prev) => {
          const ids = new Set(prev.ids);
          if (result.favorited) {
            ids.add(productId);
          } else {
            ids.delete(productId);
          }
          return { customerId: customer.id, ids };
        });
        // /hesabim gibi server-render listeleri tazelensin
        router.refresh();
      } catch {
        // Hata → iyimser güncellemeyi geri al
        setState({ customerId: customer.id, ids: new Set(favoriteIds) });
      }
    },
    [customer, favoriteIds, router],
  );

  return (
    <FavoritesContext.Provider value={{ favoriteIds, isFavorite, toggleFavorite }}>
      {children}
      {showLoginPrompt && (
        <div className="fixed bottom-5 left-1/2 z-70 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 border border-white/15 bg-neutral-950/95 px-4 py-3 text-sm text-neutral-200 shadow-2xl shadow-black/50 backdrop-blur-md">
          <div className="flex items-start justify-between gap-3">
            <p className="leading-relaxed">
              Favorileriniz bu cihazda saklanıyor. Kalıcı olması için giriş yapın.
            </p>
            <button
              type="button"
              aria-label="Kapat"
              onClick={() => setShowLoginPrompt(false)}
              className="cursor-pointer text-neutral-400 transition-colors hover:text-white"
            >
              ×
            </button>
          </div>
          <Link
            href="/hesabim"
            onClick={() => setShowLoginPrompt(false)}
            className="mt-3 inline-block border border-white/20 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.15em] text-white transition-colors hover:bg-white hover:text-black"
          >
            Giriş Yap / Hesabım →
          </Link>
        </div>
      )}
    </FavoritesContext.Provider>
  );
}

export function useFavorites(): FavoritesContextValue {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error("useFavorites must be used within a FavoritesProvider");
  }
  return context;
}

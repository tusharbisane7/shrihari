
import { useSyncExternalStore } from 'react';

import type {
  MenuItem,
  PortionSize,
} from '../services/menu';

import { getDiscountedPrice } from '../services/menu';

// =====================================================
// TYPES
// =====================================================

export type CartLine = {
  item: MenuItem;
  size: PortionSize;
  qty: number;
};

type CartUpdater =
  | CartLine[]
  | ((previous: CartLine[]) => CartLine[]);

// =====================================================
// STORAGE
// =====================================================

const KEY = 'qrDineCart';

function loadCart(): CartLine[] {
  try {
    const saved = JSON.parse(
      localStorage.getItem(KEY) || '[]'
    );

    if (!Array.isArray(saved)) return [];

    return saved.filter(
      (line) =>
        line?.item?._id &&
        ['half', 'full'].includes(line.size) &&
        Number.isFinite(Number(line.qty)) &&
        Number(line.qty) > 0
    );
  } catch {
    return [];
  }
}

// =====================================================
// SHARED CART STORE
// =====================================================

let cartStore: CartLine[] = loadCart();

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return cartStore;
}

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function updateCart(updater: CartUpdater) {
  const nextCart =
    typeof updater === 'function'
      ? updater(cartStore)
      : updater;

  cartStore = nextCart;

  try {
    localStorage.setItem(
      KEY,
      JSON.stringify(cartStore)
    );
  } catch (error) {
    console.error('Unable to save cart:', error);
  }

  notifyListeners();
}

// =====================================================
// CROSS-TAB STORAGE SYNC
// =====================================================

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY) return;

    cartStore = loadCart();
    notifyListeners();
  });
}

// =====================================================
// CART HOOK
// =====================================================

export function useCart() {
  const cart = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot
  );

  // ===================================================
  // ADD ITEM
  // ===================================================

  const add = (
    item: MenuItem,
    size: PortionSize
  ) => {
    if (size === 'half' && !item.halfPrice) {
      return;
    }

    updateCart((previous) => {
      const found = previous.find(
        (line) =>
          line.item._id === item._id &&
          line.size === size
      );

      if (found) {
        return previous.map((line) =>
          line.item._id === item._id &&
          line.size === size
            ? {
                ...line,
                item,
                qty: line.qty + 1,
              }
            : line
        );
      }

      return [
        ...previous,
        {
          item,
          size,
          qty: 1,
        },
      ];
    });
  };

  // ===================================================
  // UPDATE QUANTITY
  // ===================================================

  const update = (
    id: string,
    size: PortionSize,
    qty: number
  ) => {
    updateCart((previous) =>
      qty <= 0
        ? previous.filter(
            (line) =>
              !(
                line.item._id === id &&
                line.size === size
              )
          )
        : previous.map((line) =>
            line.item._id === id &&
            line.size === size
              ? {
                  ...line,
                  qty,
                }
              : line
          )
    );
  };

  // ===================================================
  // CLEAR CART
  // ===================================================

  const clear = () => {
    updateCart([]);
  };

  // ===================================================
  // TOTAL
  // ===================================================

  const total = cart.reduce(
    (sum, line) =>
      sum +
      getDiscountedPrice(line.item, line.size) *
        line.qty,
    0
  );

  // ===================================================
  // ITEM COUNT
  // ===================================================

  const count = cart.reduce(
    (sum, line) => sum + line.qty,
    0
  );

  return {
    cart,
    add,
    update,
    clear,
    total: Math.round(total * 100) / 100,
    count,
  };
}

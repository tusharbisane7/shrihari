
import { useEffect, useState } from 'react';

import type {
  MenuItem,
  PortionSize,
} from '../services/menu';

import { getDiscountedPrice } from '../services/menu';

export type CartLine = {
  item: MenuItem;
  size: PortionSize;
  qty: number;
};

const KEY = 'qrDineCart';

function loadCart(): CartLine[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');

    if (!Array.isArray(saved)) return [];

    return saved.filter(
      (line) =>
        line?.item?._id &&
        ['half', 'full'].includes(line.size) &&
        Number(line.qty) > 0
    );
  } catch {
    return [];
  }
}

export function useCart() {
  const [cart, setCart] = useState<CartLine[]>(loadCart);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(cart));
  }, [cart]);

  const add = (item: MenuItem, size: PortionSize) => {
    if (size === 'half' && !item.halfPrice) return;

    setCart((previous) => {
      const found = previous.find(
        (line) =>
          line.item._id === item._id &&
          line.size === size
      );

      if (found) {
        return previous.map((line) =>
          line.item._id === item._id &&
          line.size === size
            ? { ...line, item, qty: line.qty + 1 }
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

  const update = (
    id: string,
    size: PortionSize,
    qty: number
  ) => {
    setCart((previous) =>
      qty <= 0
        ? previous.filter(
            (line) =>
              !(line.item._id === id && line.size === size)
          )
        : previous.map((line) =>
            line.item._id === id && line.size === size
              ? { ...line, qty }
              : line
          )
    );
  };

  const clear = () => setCart([]);

  const total = cart.reduce(
    (sum, line) =>
      sum +
      getDiscountedPrice(line.item, line.size) * line.qty,
    0
  );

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

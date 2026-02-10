import { create } from 'zustand';

export interface CartItem {
  product_id: number;
  variant_id?: number;
  variant_name?: string;
  sku: string;
  name: string;
  price: number;
  quantity: number;
  tax_rate: number;
}

export interface Promotion {
  promotion_id: number;
  promotion_code: string;
  name: string;
  promotion_type?: string;
  discount_type?: string;
  discount_value: number;
}

interface CartState {
  items: CartItem[];
  appliedPromotion: Promotion | null;
  manualDiscount: number; // New: Manual dollar discount
  setManualDiscount: (amount: number) => void;
  addItem: (item: CartItem) => void;
  removeItem: (productId: number, variantId?: number) => void;
  updateQuantity: (productId: number, variantId: number | undefined, quantity: number) => void;
  applyPromotion: (promotion: Promotion | null) => void;
  heldCart: { items: CartItem[]; customer: any } | null; // New: For "Hold" functionality
  holdCurrentCart: (customer: any) => void;
  resumeHeldCart: () => { items: CartItem[]; customer: any } | null;
  clearCart: () => void;
  totals: {
    subtotal: number;
    tax: number;
    discount: number;
    total: number;
  };
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  appliedPromotion: null,
  manualDiscount: 0,
  heldCart: null,
  totals: { subtotal: 0, tax: 0, discount: 0, total: 0 },

  setManualDiscount: (amount) => {
    set((state) => ({
      manualDiscount: amount,
      totals: calculateTotals(state.items, state.appliedPromotion, amount)
    }));
  },

  addItem: (newItem) => {
    set((state) => {
      const existingItem = state.items.find(i => 
        i.product_id === newItem.product_id && i.variant_id === newItem.variant_id
      );
      let nextItems;
      if (existingItem) {
        nextItems = state.items.map(i => 
          i.product_id === newItem.product_id && i.variant_id === newItem.variant_id
            ? { ...i, quantity: i.quantity + newItem.quantity }
            : i
        );
      } else {
        nextItems = [...state.items, newItem];
      }
      return { items: nextItems, totals: calculateTotals(nextItems, state.appliedPromotion, state.manualDiscount) };
    });
  },

  removeItem: (productId, variantId) => {
    set((state) => {
      const nextItems = state.items.filter(i => 
        !(i.product_id === productId && i.variant_id === variantId)
      );
      return { items: nextItems, totals: calculateTotals(nextItems, state.appliedPromotion, state.manualDiscount) };
    });
  },

  updateQuantity: (productId, variantId, quantity) => {
    set((state) => {
      const nextItems = state.items.map(i => 
        (i.product_id === productId && i.variant_id === variantId) 
          ? { ...i, quantity: Math.max(1, quantity) } 
          : i
      );
      return { items: nextItems, totals: calculateTotals(nextItems, state.appliedPromotion, state.manualDiscount) };
    });
  },

  applyPromotion: (promotion) => {
    set((state) => ({
      appliedPromotion: promotion,
      totals: calculateTotals(state.items, promotion, state.manualDiscount)
    }));
  },

  holdCurrentCart: (customer) => {
    const { items } = get();
    if (items.length === 0) return;
    set({ heldCart: { items, customer }, items: [], appliedPromotion: null, manualDiscount: 0, totals: { subtotal: 0, tax: 0, discount: 0, total: 0 } });
  },

  resumeHeldCart: () => {
    const { heldCart } = get();
    if (!heldCart) return null;
    set({ 
       items: heldCart.items, 
       heldCart: null,
       totals: calculateTotals(heldCart.items, null, 0) 
    });
    return heldCart;
  },

  clearCart: () => set({ items: [], appliedPromotion: null, manualDiscount: 0, totals: { subtotal: 0, tax: 0, discount: 0, total: 0 } }),
}));

function calculateTotals(items: CartItem[], promotion: Promotion | null, manualDiscount: number) {
  const subtotal = items.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  
  let promoDiscount = 0;
  if (promotion && subtotal > 0) {
    const pType = promotion.promotion_type || promotion.discount_type;
    const isPercent = pType === 'percentage' || pType === 'percentage_discount';
    if (isPercent) {
      promoDiscount = subtotal * (promotion.discount_value / 100);
    } else if (pType === 'fixed_amount') {
      promoDiscount = Math.min(promotion.discount_value, subtotal);
    }
  }

  const totalDiscount = Math.min(subtotal, promoDiscount + manualDiscount);
  const discountedSubtotal = subtotal - totalDiscount;

  const tax = items.reduce((acc, item) => {
    const itemTotal = item.price * item.quantity;
    const discountRatio = subtotal > 0 ? discountedSubtotal / subtotal : 1;
    return acc + (itemTotal * discountRatio * (item.tax_rate / 100));
  }, 0);
  
  return {
    subtotal,
    discount: totalDiscount,
    tax,
    total: discountedSubtotal + tax
  };
}

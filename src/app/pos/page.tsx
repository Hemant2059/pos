"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Search,
  ShoppingCart,
  Trash2,
  CreditCard,
  Banknote,
  Loader2,
  CheckCircle2,
  User,
  Plus,
  Package,
  Gift,
  History,
  Tag,
  Pause,
  ArrowLeft,
  Wallet,
  Smartphone,
  Ticket,
  HandCoins,
  DollarSign,
  Sparkles,
  Phone,
  UserPlus,
  ChevronLeft,
  LayoutGrid,
  Laptop,
  Shirt,
  Coffee,
  Watch,
  Gamepad,
  Headphones,
  Music,
  Camera,
  Layers,
  Box,
  X,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCartStore } from "@/stores/use-cart-store";
import { useAuthStore } from "@/store/auth-store";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { invoke } from "@tauri-apps/api/core";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useKeyboardShortcuts, type ShortcutConfig } from "@/lib/use-keyboard-shortcuts";
import { ShortcutsHelpModal } from "@/components/pos/shortcuts-help";

const ICON_OPTIONS = [
  { name: "Package", icon: Package },
  { name: "Laptop", icon: Laptop },
  { name: "Smartphone", icon: Smartphone },
  { name: "Shirt", icon: Shirt },
  { name: "Coffee", icon: Coffee },
  { name: "Watch", icon: Watch },
  { name: "Gamepad", icon: Gamepad },
  { name: "Headphones", icon: Headphones },
  { name: "Music", icon: Music },
  { name: "Camera", icon: Camera },
  { name: "Layers", icon: Layers },
  { name: "Tag", icon: Tag },
  { name: "Box", icon: Box },
  { name: "LayoutGrid", icon: LayoutGrid },
];

export default function POSPage() {
  const { user } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const {
    items,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    totals,
    appliedPromotion,
    applyPromotion,
    holdCurrentCart,
    resumeHeldCart,
    heldCart,
    manualDiscount,
    setManualDiscount,
  } = useCartStore();

  // UI State
  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutPhase, setCheckoutPhase] = useState<"cart" | "payment">(
    "cart",
  );
  const [isDiscountDialogOpen, setIsDiscountDialogOpen] = useState(false);
  const [manualDiscountInput, setManualDiscountInput] = useState("");
  const [isCheckoutDialogOpen, setIsCheckoutDialogOpen] = useState(false);
  const [amountPaid, setAmountPaid] = useState<string>("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<string>("cash");

  // Customer Selection state
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerResults, setCustomerResults] = useState<any[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [customerLoading, setCustomerLoading] = useState(false);

  // Loyalty State
  const [loyaltyProgram, setLoyaltyProgram] = useState<any>(null);

  // Promotion State
  const [promoCode, setPromoCode] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);

  const hasCustomerPhone = !!(
    selectedCustomer?.phone && selectedCustomer.phone.trim().length >= 7
  );

  // Gift Card State
  const [giftCardCode, setGiftCardCode] = useState("");
  const [giftCardLoading, setGiftCardLoading] = useState(false);
  const [activeGiftCard, setActiveGiftCard] = useState<any>(null);
  const [isGCPaymentOpen, setIsGCPaymentOpen] = useState(false);

  // Variant Selection state
  const [isVariantDialogOpen, setIsVariantDialogOpen] = useState(false);
  const [selectedProductForVariants, setSelectedProductForVariants] = useState<any>(null);
  const [productVariants, setProductVariants] = useState<any[]>([]);

  const [productResults, setProductResults] = useState<any[]>([]);
  
  // Shortcuts Help Modal State
  const [isShortcutsHelpOpen, setIsShortcutsHelpOpen] = useState(false);
  const [productLoading, setProductLoading] = useState(false);

  // Focus search bar and fetch loyalty settings
  useEffect(() => {
    searchInputRef.current?.focus();

    // Fetch Loyalty Program
    select("SELECT * FROM loyalty_programs WHERE is_active = 1 LIMIT 1").then(
      (res) => {
        if (res && res.length > 0) {
          setLoyaltyProgram(res[0]);
        }
      },
    );
  }, []);

  // Keyboard Shortcuts Configuration
  const shortcuts: ShortcutConfig[] = [
    // Navigation & Search
    { key: 'F1', description: 'Focus search', action: () => searchInputRef.current?.focus(), context: 'cart' },
    { key: '/', description: 'Focus search', action: () => searchInputRef.current?.focus(), context: 'cart' },
    { key: 'Escape', description: 'Clear/Cancel', action: () => {
      if (checkoutPhase === 'payment') {
        setCheckoutPhase('cart');
        setIsCheckoutDialogOpen(false);
      } else {
        setSearchQuery('');
        setIsDiscountDialogOpen(false);
      }
    }, context: 'both', preventDefault: false },
    
    // Cart Management
    { key: 'F2', description: 'Clear cart', action: () => {
      if (items.length > 0 && confirm('Clear entire cart?')) {
        clearCart();
        toast.info('Cart cleared');
      }
    }, context: 'cart' },
    { key: 'Delete', description: 'Remove last item', action: () => {
      if (items.length > 0) {
        const lastItem = items[items.length - 1];
        removeItem(lastItem.product_id, lastItem.variant_id);
      }
    }, context: 'cart' },
    { key: '+', description: 'Increase quantity', action: () => {
      if (items.length > 0) {
        const lastItem = items[items.length - 1];
        updateQuantity(lastItem.product_id, lastItem.variant_id, lastItem.quantity + 1);
      }
    }, context: 'cart' },
    { key: '-', description: 'Decrease quantity', action: () => {
      if (items.length > 0) {
        const lastItem = items[items.length - 1];
        if (lastItem.quantity > 1) {
          updateQuantity(lastItem.product_id, lastItem.variant_id, lastItem.quantity - 1);
        }
      }
    }, context: 'cart' },
    
    // Hold/Resume Cart
    { key: 'F3', description: 'Hold cart', action: () => {
      if (items.length > 0) {
        holdCurrentCart(selectedCustomer);
        toast.success('Cart held');
      }
    }, context: 'cart' },
    { key: 'h', alt: true, description: 'Hold cart', action: () => {
      if (items.length > 0) {
        holdCurrentCart(selectedCustomer);
        toast.success('Cart held');
      }
    }, context: 'cart' },
    { key: 'F4', description: 'Resume cart', action: () => {
      if (heldCart && heldCart.items && heldCart.items.length > 0) {
        resumeHeldCart();
        toast.success('Cart resumed');
      }
    }, context: 'cart' },
    { key: 'r', alt: true, description: 'Resume cart', action: () => {
      if (heldCart && heldCart.items && heldCart.items.length > 0) {
        resumeHeldCart();
        toast.success('Cart resumed');
      }
    }, context: 'cart' },
    
    // Payment
    { key: 'F9', description: 'Proceed to payment', action: () => {
      if (items.length > 0) {
        setIsCheckoutDialogOpen(true);
        setCheckoutPhase('payment');
      }
    }, context: 'cart' },
    { key: '1', description: 'Select Cash', action: () => setSelectedPaymentMethod('cash'), context: 'payment' },
    { key: '2', description: 'Select Card', action: () => setSelectedPaymentMethod('card'), context: 'payment' },
    { key: '3', description: 'Select Mobile', action: () => setSelectedPaymentMethod('mobile_payment'), context: 'payment' },
    { key: '4', description: 'Select Gift Card', action: () => setSelectedPaymentMethod('gift_card'), context: 'payment' },
    { key: 'Enter', ctrl: true, description: 'Complete payment', action: () => {
      if (checkoutPhase === 'payment' && items.length > 0) {
        handleCompleteSale(selectedPaymentMethod);
      }
    }, context: 'payment' },
    
    // Help
    { key: 'F12', description: 'Show shortcuts', action: () => setIsShortcutsHelpOpen(true), context: 'both' },
    { key: '?', description: 'Show shortcuts', action: () => setIsShortcutsHelpOpen(true), context: 'both' },
  ];

  // Initialize keyboard shortcuts
  useKeyboardShortcuts({
    shortcuts,
    enabled: true,
    currentContext: checkoutPhase,
  });

  // Search customers
  useEffect(() => {
    if (customerSearch.trim().length > 1) {
      const fetchCustomers = async () => {
        setCustomerLoading(true);
        try {
          const results = await select<any>(
            `SELECT c.*, cl.points_balance
             FROM customers c
             LEFT JOIN customer_loyalty cl ON c.customer_id = cl.customer_id
             WHERE c.first_name LIKE ? OR c.last_name LIKE ? OR c.phone LIKE ? 
             GROUP BY c.customer_id
             LIMIT 5`,
            [
              `%${customerSearch}%`,
              `%${customerSearch}%`,
              `%${customerSearch}%`,
            ],
          );
          setCustomerResults(results);
        } catch (error) {
          console.error("Customer search failed:", error);
        } finally {
          setCustomerLoading(false);
        }
      };
      const delaySearch = setTimeout(fetchCustomers, 300);
      return () => clearTimeout(delaySearch);
    } else {
      setCustomerResults([]);
    }
  }, [customerSearch]);

  useEffect(() => {
    if (searchQuery.trim().length > 1) {
      const fetchProducts = async () => {
        setProductLoading(true);
        try {
          const results = await select<any>(
            `SELECT 
               p.product_id, p.product_name, p.sku, p.retail_price, p.tax_rate, p.has_variants, p.is_bundle,
               COALESCE((SELECT quantity_available FROM inventory WHERE product_id = p.product_id AND store_id = 1), 0) AS stock
             FROM products p
             WHERE p.sku LIKE ? OR p.barcode LIKE ? OR p.product_name LIKE ?
             ORDER BY p.updated_at DESC
             LIMIT 8`,
            [`%${searchQuery}%`, `%${searchQuery}%`, `%${searchQuery}%`],
          );
          setProductResults(results);
        } catch (error) {
          setProductResults([]);
        } finally {
          setProductLoading(false);
        }
      };
      const delay = setTimeout(fetchProducts, 300);
      return () => clearTimeout(delay);
    } else {
      setProductResults([]);
    }
  }, [searchQuery]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    try {
      // 1. Check for exact Variant SKU/Barcode match
      const [variant] = await select<any>(
         `SELECT v.*, p.product_name, p.retail_price, p.tax_rate, p.product_id
          FROM product_variants v
          JOIN products p ON v.product_id = p.product_id
          WHERE v.variant_sku = ? OR v.barcode = ?
          LIMIT 1`,
          [searchQuery, searchQuery]
      );

      if (variant) {
         // Add specific variant
         addItem({
            product_id: variant.product_id,
            variant_id: variant.variant_id,
            sku: variant.variant_sku,
            name: `${variant.product_name} - ${variant.variant_name}`,
            price: variant.additional_price ? variant.retail_price + variant.additional_price : variant.retail_price,
            quantity: 1,
            tax_rate: variant.tax_rate,
         });
         toast.success(`Added ${variant.product_name} (${variant.variant_name})`);
         setSearchQuery("");
         return;
      }

      // 2. Check for Product match (SKU/Barcode exact first, then Name LIKE)
      const products = await select<any>(
        `SELECT * FROM products 
         WHERE sku = ? OR barcode = ? OR product_name LIKE ?
         ORDER BY 
           CASE 
             WHEN barcode = ? THEN 1 
             WHEN sku = ? THEN 2 
             ELSE 3 
           END
         LIMIT 1`,
        [searchQuery, searchQuery, `%${searchQuery}%`, searchQuery, searchQuery],
      );
      
      const product = products[0];

      if (product) {
        if (product.has_variants) {
          fetchAndOpenVariants(product);
        } else {
          addItem({
            product_id: product.product_id,
            sku: product.sku,
            name: product.product_name,
            price: product.retail_price,
            quantity: 1,
            tax_rate: product.tax_rate,
          });
          toast.success(`Added ${product.product_name}`);
        }
        setSearchQuery("");
      } else {
        toast.error("Product not found");
      }
    } catch (error) {
      console.error(error);
      toast.error("Search failed");
    }
  };

  const handleCheckGiftCard = async () => {
    if (!giftCardCode.trim()) return;
    setGiftCardLoading(true);
    try {
      const [card] = await select<any>(
        "SELECT * FROM gift_cards WHERE card_number = ? AND status = 'active' AND (expiry_date IS NULL OR expiry_date > DATE('now'))",
        [giftCardCode],
      );
      if (card) {
        setActiveGiftCard(card);
        toast.success(`Balance: $${card.current_balance.toFixed(2)}`);
      } else {
        toast.error("Invalid, inactive or expired gift card");
      }
    } catch (error) {
      toast.error("Failed to check gift card");
    } finally {
      setGiftCardLoading(false);
    }
  };

  const handeApplyPromoCode = async () => {
    if (!promoCode.trim()) return;
    setPromoLoading(true);
    try {
      const [promo] = await select<any>(
        `SELECT * FROM promotions
         WHERE promotion_code = ? AND is_active = 1
         AND datetime('now') BETWEEN start_date AND end_date`,
        [promoCode.toUpperCase()],
      );
      if (promo) {
        applyPromotion(promo);
        toast.success(`Applied: ${promo.name}`);
        setPromoCode("");
      } else {
        toast.error("Invalid or expired promo code");
      }
    } catch (error) {
      toast.error("Failed to apply promo code");
    } finally {
      setPromoLoading(false);
    }
  };

  // Print receipt for the current sale using a hidden iframe
  const printReceiptForOrder = async (
    orderNumber: string,
    paymentMethod: string,
  ) => {
    try {
      let paperWidthMm = 80;
      let fontScale = 0.75;
      let separatorStyle = "dashed";
      let separatorThickness = 1;
      let printToPdf = true;
      try {
        const [ps] = await select<any>(
          `SELECT * FROM pos_settings WHERE store_id = 1 LIMIT 1`,
        );
        if (ps) {
          paperWidthMm = ps.printer_paper_width_mm ?? paperWidthMm;
          fontScale = ps.font_scale ?? fontScale;
          separatorStyle = ps.separator_style ?? separatorStyle;
          separatorThickness = ps.separator_thickness ?? separatorThickness;
          printToPdf = (ps.print_to_pdf ?? 1) === 1;
        }
      } catch {
        // Defaults already set
      }
      let storeName = "My Store";
      let storeAddress = "";
      let storeCity = "";
      let storePostal = "";
      let storePhone = "";
      let storeEmail = "";
      try {
        const [st] = await select<any>(
          `SELECT name, address, city, postal_code, phone, email FROM stores WHERE store_id = 1 LIMIT 1`,
        );
        if (st) {
          storeName = st.name ?? storeName;
          storeAddress = st.address ?? storeAddress;
          storeCity = st.city ?? storeCity;
          storePostal = st.postal_code ?? storePostal;
          storePhone = st.phone ?? storePhone;
          storeEmail = st.email ?? storeEmail;
        }
      } catch {
        // Keep defaults
      }
      const currencySign = "₹";
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const displayDate = `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())},${pad(d.getHours())}:${pad(d.getMinutes())}`;
      const sepClass =
        separatorStyle === "none"
          ? ""
          : separatorStyle === "bold"
            ? "border-top:2px solid #000;"
            : separatorStyle === "dashed"
              ? `border-top:${separatorThickness}px dashed #000;`
              : `border-top:${separatorThickness}px solid #000;`;
      const itemsRows = items
        .map(
          (it) => `
          <div style="display:grid;grid-template-columns:${paperWidthMm === 80 ? "5.5fr 1fr 1.5fr 2fr" : "4.5fr 1fr 2fr 2.5fr"};gap:4px;padding:2px 0;">
            <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${it.name}</div>
            <div style="text-align:center;">${it.quantity}</div>
            <div style="text-align:right;">${currencySign}${it.price.toFixed(2)}</div>
            <div style="text-align:right;">${currencySign}${(it.price * it.quantity).toFixed(2)}</div>
          </div>
        `,
        )
        .join("");
      const content = `
        <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; padding: 3mm; font-size:${fontScale}rem;">
          <div style="text-align:center;font-weight:700;font-size:${fontScale + 0.05}rem;">${storeName}</div>
          ${storeAddress ? `<div style="text-align:center;font-size:${fontScale - 0.05}rem;">${storeAddress}</div>` : ""}
          ${storeCity || storePostal ? `<div style="text-align:center;font-size:${fontScale - 0.05}rem;">${storeCity} ${storePostal}</div>` : ""}
          ${storePhone || storeEmail ? `<div style="text-align:center;font-size:${fontScale - 0.05}rem;">Ph: ${storePhone} ${storeEmail ? "| " + storeEmail : ""}</div>` : ""}
          <div style="margin:4px 0;${sepClass}"></div>
          <div style="display:flex;justify-content:space-between;font-size:${fontScale - 0.05}rem;">
            <span>Invoice No: ${orderNumber}</span><span>Date: ${displayDate}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:${fontScale - 0.05}rem;">
            <span>Cashier: ${user?.username || "Cashier"}</span><span>Customer: ${selectedCustomer?.phone || selectedCustomer?.first_name || "GUEST"}</span>
          </div>
          <div style="margin:4px 0;${sepClass}"></div>
          <div style="font-weight:700;font-size:${fontScale - 0.02}rem;display:grid;grid-template-columns:${paperWidthMm === 80 ? "5.5fr 1fr 1.5fr 2fr" : "4.5fr 1fr 2fr 2.5fr"};gap:4px;">
            <div>ITEM</div><div style="text-align:center;">QTY</div><div style="text-align:right;">RATE</div><div style="text-align:right;">TOTAL</div>
          </div>
          ${itemsRows}
          <div style="margin:4px 0;${sepClass}"></div>
          <div style="font-size:${fontScale - 0.02}rem;">
            <div style="display:flex;justify-content:space-between;"><span>SubTotal:</span><span>${currencySign}${totals.subtotal.toFixed(2)}</span></div>
            ${totals.tax > 0 ? `<div style="display:flex;justify-content:space-between;"><span>Tax:</span><span>${currencySign}${totals.tax.toFixed(2)}</span></div>` : ""}
            ${totals.discount > 0 ? `<div style="display:flex;justify-content:space-between;"><span>Discount:</span><span>-${currencySign}${totals.discount.toFixed(2)}</span></div>` : ""}
          </div>
          <div style="margin:4px 0;${sepClass}"></div>
          <div style="display:flex;justify-content:space-between;font-weight:700;">
            <span>Total</span><span>${currencySign}${totals.total.toFixed(2)}</span>
          </div>
          <div style="margin:6px 0;${sepClass}"></div>
          <div style="text-align:center;font-size:${fontScale - 0.05}rem;">THANK YOU</div>
          <div style="text-align:center;font-size:${fontScale - 0.08}rem;margin-top:4px;">${orderNumber}</div>
        </div>
      `;
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = `${paperWidthMm}mm`;
      iframe.style.height = "0";
      iframe.style.visibility = "hidden";
      document.body.appendChild(iframe);
      const doc =
        iframe.contentDocument || iframe.contentWindow?.document || null;
      if (!doc) {
        toast.error("Print frame not available");
        document.body.removeChild(iframe);
        return;
      }
      const headAssets = Array.from(
        document.head.querySelectorAll('link[rel="stylesheet"], style'),
      )
        .map((el) => el.outerHTML)
        .join("");
      const extraStyles = `<style>html, body { margin: 0; padding: 0; } @page { size: ${paperWidthMm}mm auto; margin: 0; }</style>`;
      doc.open();
      doc.write(
        `<html><head>${headAssets}${extraStyles}</head><body>${content}</body></html>`,
      );
      doc.close();
      iframe.onload = () => {
        try {
          if (printToPdf) {
            const prevTitle = document.title;
            document.title = `${orderNumber}`;
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
            document.title = prevTitle;
          } else {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          }
        } finally {
          setTimeout(() => {
            document.body.removeChild(iframe);
          }, 500);
        }
      };
    } catch {
      toast.error("Auto print failed");
    }
  };

  const handleSaveQuotation = async () => {
    if (items.length === 0 || isProcessing) return;
    if (!hasCustomerPhone) {
      toast.error("Customer phone required for Quotations");
      return;
    }

    setIsProcessing(true);
    try {
      const orderNumber = `QTN-${Date.now()}`;

      // 1. Create quotient record
      await execute(
        `INSERT INTO sales_orders (
          order_number, store_id, customer_id, cashier_id, subtotal, discount_amount, tax_amount,
          total_amount, order_status, payment_status
        ) VALUES (?, 1, ?, ?, ?, ?, ?, ?, 'quotation', 'unpaid')`,
        [
          orderNumber,
          selectedCustomer?.customer_id || 1,
          user?.employee_id || null,
          totals.subtotal,
          totals.discount,
          totals.tax,
          totals.total,
        ],
      );

      const orders = await select<{ order_id: number }>(
        "SELECT order_id FROM sales_orders WHERE order_number = ?",
        [orderNumber],
      );
      const orderId = orders[0].order_id;

      // 2. Add items
      for (const item of items) {
        await execute(
          "INSERT INTO sales_order_items (order_id, product_id, quantity, unit_price, tax_rate, tax_amount, line_total) VALUES (?, ?, ?, ?, ?, ?, ?)",
          [
            orderId,
            item.product_id,
            item.quantity,
            item.price,
            item.tax_rate,
            (item.price * item.quantity * item.tax_rate) / 100,
            item.price * item.quantity,
          ],
        );
      }

      toast.success("Quotation saved successfully!");
      clearCart();
      setSelectedCustomer(null);
      setSearchQuery("");
    } catch (error: any) {
      console.error("Quotation capture failed:", error);
      toast.error("Failed to save quotation");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCompleteSale = async (paymentMethod: string) => {
    if (items.length === 0 || isProcessing) return;
    if (!hasCustomerPhone) {
      toast.error("Customer phone required");
      return;
    }

    setIsProcessing(true);
    try {
      const orderNumber = `ORD-${Date.now()}`;

      const changeDue =
        paymentMethod === "cash"
          ? Math.max(0, parseFloat(amountPaid || "0") - totals.total)
          : 0;
      if (
        paymentMethod === "gift_card" &&
        (!activeGiftCard || activeGiftCard.current_balance < totals.total)
      ) {
        toast.error("Insufficient gift card balance");
        setIsProcessing(false);
        return;
      }

      const pointsRedeemed =
        paymentMethod === "points" && loyaltyProgram
          ? Math.ceil(totals.total / loyaltyProgram.points_redemption_value)
          : 0;

      // 1. Create sale record
      try {
        await execute(
          `INSERT INTO sales_orders (
            order_number, store_id, customer_id, cashier_id, subtotal, discount_amount, tax_amount,
            total_amount, points_redeemed, promotion_id, order_status, payment_status
          ) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', 'paid')`,
          [
            orderNumber,
            selectedCustomer?.customer_id || 1, // Fallback to Guest
            user?.employee_id || null,
            totals.subtotal,
            totals.discount,
            totals.tax,
            totals.total,
            pointsRedeemed,
            appliedPromotion?.promotion_id || null,
          ],
        );
      } catch (e: any) {
        throw new Error(`Order Creation Failed: ${e.message}`);
      }

      const orders = await select<{ order_id: number }>(
        "SELECT order_id FROM sales_orders WHERE order_number = ?",
        [orderNumber],
      );
      const orderId = orders[0].order_id;

      // 2. Add items, update inventory, and create warranties
      for (const item of items) {
        try {
          await execute(
            "INSERT INTO sales_order_items (order_id, product_id, variant_id, quantity, unit_price, tax_rate, tax_amount, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [
              orderId,
              item.product_id,
              item.variant_id || null,
              item.quantity,
              item.price,
              item.tax_rate,
              (item.price * item.quantity * item.tax_rate) / 100,
              item.price * item.quantity,
            ],
          );
        } catch (e: any) {
          throw new Error(
            `Order Item Record Failed: ${e.message} (Product: ${item.name})`,
          );
        }

        try {
          // Check if item is a bundle
          const [productInfo] = await select<{ is_bundle: number }>(
             "SELECT is_bundle FROM products WHERE product_id = ?",
             [item.product_id]
          );

          if (productInfo?.is_bundle) {
             // Handle Bundle Stock Deduction
             const bundleItems = await select<{ product_id: number; variant_id: number; quantity: number }>(
                `SELECT pbi.product_id, pbi.variant_id, pbi.quantity 
                 FROM product_bundle_items pbi
                 INNER JOIN product_bundles pb ON pb.bundle_id = pbi.bundle_id
                 WHERE pb.product_id = ?`,
                [item.product_id]
             );
             
             for (const bItem of bundleItems) {
                const deductionQty = bItem.quantity * item.quantity;
                if (bItem.variant_id) {
                   await execute(
                      "UPDATE inventory SET quantity_available = quantity_available - ?, quantity_on_hand = quantity_on_hand - ?, updated_at = CURRENT_TIMESTAMP WHERE variant_id = ? AND store_id = 1",
                      [deductionQty, deductionQty, bItem.variant_id]
                   );
                } else {
                   await execute(
                      "UPDATE inventory SET quantity_available = quantity_available - ?, quantity_on_hand = quantity_on_hand - ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND store_id = 1",
                      [deductionQty, deductionQty, bItem.product_id]
                   );
                }
             }

          } else if (item.variant_id) {
            // Handle Variant Stock Deduction
            await execute(
              "UPDATE inventory SET quantity_available = quantity_available - ?, quantity_on_hand = quantity_on_hand - ?, updated_at = CURRENT_TIMESTAMP WHERE variant_id = ? AND store_id = 1",
              [item.quantity, item.quantity, item.variant_id],
            );
          } else {
            // Handle Standard Product Stock Deduction
            await execute(
              "UPDATE inventory SET quantity_available = quantity_available - ?, quantity_on_hand = quantity_on_hand - ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND store_id = 1",
              [item.quantity, item.quantity, item.product_id],
            );
          }

        } catch (e: any) {
          throw new Error(
            `Inventory Update Failed: ${e.message} (Product: ${item.name})`,
          );
        }

        try {
          const [prod] = await select<{ has_warranty: number }>(
            "SELECT has_warranty FROM products WHERE product_id = ?",
            [item.product_id],
          );
          if (prod && prod.has_warranty === 1) {
            const warrantyNumber = `W-${orderNumber.split("-")[1]}-${item.product_id}`;
            await execute(
              `
              INSERT INTO warranties (warranty_number, product_id, customer_id, order_item_id, warranty_type, purchase_date, warranty_start_date, warranty_end_date)
              SELECT ?, ?, ?, last_insert_rowid(), 'store', DATE('now'), DATE('now'), DATE('now', '+1 year')
            `,
              [
                warrantyNumber,
                item.product_id,
                selectedCustomer?.customer_id || 1,
              ],
            );
          }
        } catch (e: any) {
          console.warn("Warranty creation failed (non-blocking):", e.message);
        }
      }

      // 3. Record Payment
      try {
        await execute(
          `
          INSERT INTO payments (order_id, payment_method, amount, processed_by)
          VALUES (?, ?, ?, ?)
        `,
          [orderId, paymentMethod, totals.total, user?.user_id || null],
        );
      } catch (e: any) {
        throw new Error(`Payment Record Failed: ${e.message}`);
      }

      // 4. Gift Card Update
      if (paymentMethod === "gift_card" && activeGiftCard) {
        try {
          const newBalance = activeGiftCard.current_balance - totals.total;
          await execute(
            `
            UPDATE gift_cards SET current_balance = ?, last_transaction_date = CURRENT_TIMESTAMP WHERE gift_card_id = ?
          `,
            [newBalance, activeGiftCard.gift_card_id],
          );

          await execute(
            `
            INSERT INTO gift_card_transactions (gift_card_id, transaction_type, amount, balance_before, balance_after, order_id, processed_by)
            VALUES (?, 'redemption', ?, ?, ?, ?, ?)
          `,
            [
              activeGiftCard.gift_card_id,
              -totals.total,
              activeGiftCard.current_balance,
              newBalance,
              orderId,
              user?.user_id || null,
            ],
          );
        } catch (e: any) {
          throw new Error(`Gift Card Update Failed: ${e.message}`);
        }
      }

      // 5. Loyalty Update (Earn or Redeem)
      try {
        if (selectedCustomer) {
          // Ensure loyalty profile exists
          const loyaltyEntries = await select<any>(
            "SELECT loyalty_id FROM customer_loyalty WHERE customer_id = ?",
            [selectedCustomer.customer_id],
          );
          let loyaltyId;

          // Create if missing
          if (loyaltyEntries.length === 0) {
            const memberNum = `LOY-${selectedCustomer.customer_id}-${Date.now().toString().slice(-4)}`;
            await execute(
              "INSERT INTO customer_loyalty (customer_id, program_id, member_number, points_balance) VALUES (?, ?, ?, 0)",
              [
                selectedCustomer.customer_id,
                loyaltyProgram?.program_id || 1,
                memberNum,
              ],
            );
            const newLoyalty = await select<{ id: number }>(
              "SELECT last_insert_rowid() as id",
            );
            loyaltyId = newLoyalty[0].id;
          } else {
            loyaltyId = loyaltyEntries[0].loyalty_id;
          }

          if (paymentMethod === "points") {
            // REDEMPTION
            await execute(
              "UPDATE customer_loyalty SET points_balance = points_balance - ?, points_redeemed_lifetime = points_redeemed_lifetime + ?, updated_at = CURRENT_TIMESTAMP WHERE loyalty_id = ?",
              [pointsRedeemed, pointsRedeemed, loyaltyId],
            );
            await execute(
              "INSERT INTO loyalty_transactions (loyalty_id, transaction_type, points, reference_type, reference_id, balance_after) SELECT ?, 'redeemed', ?, 'sale', ?, points_balance FROM customer_loyalty WHERE loyalty_id = ?",
              [loyaltyId, pointsRedeemed, orderId, loyaltyId],
            );
          } else {
            // EARNING (Standard)
            const pointsEarned = Math.floor(
              totals.total * (loyaltyProgram?.points_per_dollar || 1),
            );
            await execute(
              "UPDATE customer_loyalty SET points_balance = points_balance + ?, points_earned_lifetime = points_earned_lifetime + ?, updated_at = CURRENT_TIMESTAMP WHERE loyalty_id = ?",
              [pointsEarned, pointsEarned, loyaltyId],
            );
            await execute(
              "INSERT INTO loyalty_transactions (loyalty_id, transaction_type, points, reference_type, reference_id, balance_after) SELECT ?, 'earned', ?, 'sale', ?, points_balance FROM customer_loyalty WHERE loyalty_id = ?",
              [loyaltyId, pointsEarned, orderId, loyaltyId],
            );

            // Record points earned on order
            await execute(
              "UPDATE sales_orders SET points_earned = ? WHERE order_id = ?",
              [pointsEarned, orderId],
            );
          }
        }
      } catch (e: any) {
        console.warn("Loyalty update failed (non-blocking):", e.message);
      }

      // 6. Log Checkout Event
      try {
        await execute(
          "INSERT INTO audit_log (user_id, action_type, table_name, record_id, timestamp) VALUES (?, 'order_complete', 'sales_orders', ?, CURRENT_TIMESTAMP)",
          [user?.user_id || null, orderId],
        );
      } catch (e: any) {
        console.warn("Audit Log failed (non-blocking):", e.message);
      }

      // 7. Update Daily Summary
      try {
        await execute(
          `
          INSERT INTO daily_sales_summary (store_id, summary_date, total_transactions, total_items_sold, gross_sales, tax_collected, net_sales)
          VALUES (1, DATE('now'), 1, ?, ?, ?, ?)
          ON CONFLICT(store_id, summary_date) DO UPDATE SET
            total_transactions = total_transactions + 1,
            total_items_sold = total_items_sold + excluded.total_items_sold,
            gross_sales = gross_sales + excluded.gross_sales,
            tax_collected = tax_collected + excluded.tax_collected,
            net_sales = net_sales + excluded.net_sales
        `,
          [
            items.reduce((acc, i) => acc + i.quantity, 0),
            totals.subtotal,
            totals.tax,
            totals.total,
            items.reduce((acc, i) => acc + i.quantity, 0),
            totals.subtotal,
            totals.tax,
            totals.total,
          ],
        );
      } catch (e: any) {
        console.warn("Daily Summary failed (non-blocking):", e.message);
      }

      toast.success(
        paymentMethod === "cash"
          ? `Sale completed. Change: $${changeDue.toFixed(2)}`
          : "Sale completed successfully",
        {
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
          action: {
            label: "Print",
            onClick: () => printReceiptForOrder(orderNumber, paymentMethod),
          },
        },
      );

      // Trigger auto print
      await printReceiptForOrder(orderNumber, paymentMethod);

      clearCart();
      setCheckoutPhase("cart");
      setSelectedCustomer(null);
      applyPromotion(null);
      setCustomerSearch("");
      setActiveGiftCard(null);
      setIsGCPaymentOpen(false);
      setIsCheckoutDialogOpen(false);
      setAmountPaid("");
    } catch (error: any) {
      console.error("Checkout failed deep dive:", {
        message: error.message,
        code: error.code,
        user: { user_id: user?.user_id, employee_id: user?.employee_id },
        selectedCustomer: selectedCustomer?.customer_id,
        itemsCount: items.length,
        paymentMethod,
      });
      toast.error(`Checkout failed: ${error.message || "Unknown error"}`);
    } finally {
      setIsProcessing(false);
      searchInputRef.current?.focus();
    }
  };

  const handleAutoCreateCustomer = async (phone: string) => {
    if (!phone) return;

    try {
      const customerCode = `CUST-${Date.now().toString().slice(-4)}`;
      // Create customer with just phone, names will be 'Guest' / null
      await execute(
        "INSERT INTO customers (customer_code, first_name, last_name, phone, customer_type) VALUES (?, 'Guest', ?, ?, 'retail')",
        [customerCode, phone.slice(-4), phone],
      );

      const [newCustomer] = await select<any>(
        "SELECT * FROM customers WHERE phone = ? ORDER BY customer_id DESC LIMIT 1",
        [phone],
      );

      if (newCustomer) {
        setSelectedCustomer(newCustomer);
        setCustomerSearch("");
        toast.success(`Customer created: ${phone}`);
      }
    } catch (error) {
      console.error("Auto-create failed:", error);
      toast.error("Failed to create customer");
    }
  };

  // Products & Categories state
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );
  const [products, setProducts] = useState<any[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);

  // Fetch initial data
  useEffect(() => {
    const initData = async () => {
      try {
        // Attempt to fetch with visual fields
        let catData: any[] = [];
        try {
          catData = await select(
            "SELECT category_id, name, color, icon FROM categories WHERE is_active = 1 ORDER BY display_order ASC",
          );
        } catch (dbErr) {
          console.warn(
            "Categories visual fields missing, falling back to basic query",
            dbErr,
          );
          // Fallback for when migrations haven't run yet
          catData = await select(
            "SELECT category_id, name FROM categories WHERE is_active = 1 ORDER BY display_order ASC",
          );
        }
        setCategories(catData);
      } catch (e) {
        console.error("Failed to load POS categories", e);
      }
    };
    initData();
  }, []);

  const fetchProducts = async (catId: number | null) => {
    setProductsLoading(true);
    try {
      let query = `
        SELECT p.*, COALESCE(SUM(i.quantity_available), 0) as stock
        FROM products p
        LEFT JOIN inventory i ON p.product_id = i.product_id AND i.store_id = 1
        WHERE p.status = 'active'
      `;
      const params = [];
      if (catId) {
        query += " AND p.category_id = ?";
        params.push(catId);
      }
      query += " GROUP BY p.product_id ORDER BY p.product_name ASC LIMIT 100";

      const data = await select<any>(query, params);
      setProducts(data);
    } catch (e) {
      console.error("Failed to fetch products for grid", e);
    } finally {
      setProductsLoading(false);
    }
  };

  useEffect(() => {
    if (selectedCategoryId) fetchProducts(selectedCategoryId);
  }, [selectedCategoryId]);

  const handleProductClick = (product: any) => {
    if (product.stock <= 0) {
      toast.warning(`${product.product_name} is out of stock`);
    }
    
    if (product.has_variants) {
      fetchAndOpenVariants(product);
    } else {
      addItem({
        product_id: product.product_id,
        sku: product.sku,
        name: product.product_name,
        price: product.retail_price,
        quantity: 1,
        tax_rate: product.tax_rate,
      });
      toast.success(`Added ${product.product_name}`);
    }
  };

  const fetchAndOpenVariants = async (product: any) => {
    try {
      const variants = await select<any>(
        `SELECT 
           v.*, 
           COALESCE((SELECT quantity_available FROM inventory WHERE variant_id = v.variant_id AND store_id = 1), 0) as stock
         FROM product_variants v 
         WHERE v.product_id = ?`,
        [product.product_id]
      );
      setProductVariants(variants);
      setSelectedProductForVariants(product);
      setIsVariantDialogOpen(true);
    } catch (error) {
      toast.error("Failed to load variants");
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="flex gap-4 flex-1 overflow-hidden">
        {/* Left Area: Search, Categories & Products */}
        <div className="flex-1 flex flex-col gap-4 overflow-hidden">
          {/* Integrated Search & Categories Row */}
          <div className="flex gap-4 items-center shrink-0">
            <Card className="flex-1 bg-card/50 border-border/40 shadow-sm overflow-visible relative z-30">
              <CardContent className="p-1 px-3">
                <form onSubmit={handleSearch} className="relative group">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-emerald-500 transition-colors" />
                  <Input
                    ref={searchInputRef}
                    placeholder="Scan or Search Products..."
                    className="h-9 pl-9 text-xs bg-transparent border-none focus-visible:ring-0 shadow-none"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && productResults.length > 0) {
                        e.preventDefault();
                        handleProductClick(productResults[0]);
                        setSearchQuery("");
                        setProductResults([]);
                      }
                    }}
                  />
                  {searchQuery.length > 1 && (
                    <div className="absolute left-0 right-0 top-full mt-2 space-y-1 max-h-60 overflow-auto rounded-xl border border-border/40 bg-background/95 p-1 z-50 shadow-lg shadow-emerald-500/10 backdrop-blur-sm">
                      {productLoading ? (
                        <div className="p-3 text-center">
                          <Loader2 className="w-4 h-4 animate-spin mx-auto opacity-40" />
                        </div>
                      ) : productResults.length > 0 ? (
                        productResults.map((p) => (
                          <button
                            key={`suggest-${p.product_id}`}
                            className="w-full flex items-center justify-between p-2.5 text-left hover:bg-emerald-500/10 rounded-lg transition-colors"
                            onClick={() => {
                              handleProductClick(p);
                              setSearchQuery("");
                              setProductResults([]);
                            }}
                          >
                            <div className="flex flex-col">
                              <span className="text-xs font-black uppercase tracking-tight">
                                {p.product_name}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                {p.sku}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="outline"
                                className="text-[9px] font-black"
                              >
                                ${Number(p.retail_price).toFixed(2)}
                              </Badge>
                              <Badge
                                variant={
                                  p.stock > 0 ? "outline" : "destructive"
                                }
                                className="text-[9px] font-black"
                              >
                                {p.stock > 0 ? `${p.stock} in stock` : "Out"}
                              </Badge>
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="p-2 text-center text-[10px] text-muted-foreground">
                          No products found
                        </div>
                      )}
                    </div>
                  )}
                </form>
                {selectedCustomer && (
                  <div className="flex items-center space-x-2 p-2 border rounded-md bg-green-50">
                    <User className="h-4 w-4" />
                    <span>
                      {selectedCustomer.first_name} {selectedCustomer.last_name}{" "}
                      ({selectedCustomer.phone})
                    </span>
                    <Badge variant="secondary">Selected</Badge>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Product/Category Grid Area */}
          <Card className="flex-1 bg-card/30 border-border/40 overflow-hidden flex flex-col rounded-xl shadow-inner">
            <ScrollArea className="flex-1 p-4">
              {productsLoading ? (
                <div className="flex items-center justify-center h-64">
                  <Loader2 className="w-10 h-10 animate-spin text-emerald-500" />
                </div>
              ) : !selectedCategoryId && products.length === 0 ? (
                /* Category Tiles Mode */
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 pb-8">
                  {categories.map((cat) => {
                    const IconComp =
                      ICON_OPTIONS.find((i) => i.name === cat.icon)?.icon ||
                      Package;
                    return (
                      <button
                        key={`pos-cat-tile-${cat.category_id || "all"}`}
                        onClick={() => setSelectedCategoryId(cat.category_id)}
                        className="group flex flex-col items-center justify-center p-6 bg-card border border-border/40 rounded-2xl hover:border-emerald-500/50 hover:shadow-xl hover:shadow-emerald-500/5 transition-all text-center gap-3 relative overflow-hidden active:scale-95"
                      >
                        <div
                          className="w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-lg transition-transform group-hover:scale-110"
                          style={{ backgroundColor: cat.color || "#10b981" }}
                        >
                          <IconComp className="w-8 h-8" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-black uppercase tracking-widest text-foreground group-hover:text-emerald-500 transition-colors">
                            {cat.name}
                          </span>
                        </div>
                        {/* Subtle background glow */}
                        <div
                          className="absolute -bottom-4 -right-4 w-12 h-12 opacity-10 blur-2xl rounded-full"
                          style={{ backgroundColor: cat.color || "#10b981" }}
                        />
                      </button>
                    );
                  })}
                </div>
              ) : (
                /* Product Grid Mode */
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedCategoryId(null);
                        setProducts([]);
                      }}
                      className="h-8 px-2 text-[10px] font-black uppercase tracking-widest text-emerald-600 hover:text-emerald-700 hover:bg-emerald-500/5"
                    >
                      <ChevronLeft className="w-3 h-3 mr-1" />
                      Back to Categories
                    </Button>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className="text-[10px] font-black uppercase tracking-tighter border-emerald-500/20 bg-emerald-500/5 text-emerald-600"
                      >
                        {categories.find(
                          (c) => c.category_id === selectedCategoryId,
                        )?.name || "Results"}
                      </Badge>
                    </div>
                  </div>

                  {products.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-64 text-muted-foreground italic">
                      <Package className="w-12 h-12 mb-4 opacity-20" />
                      <p>No products found in this category</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 pb-8">
                      {products.map((p) => (
                        <button
                          key={`pos-prod-${p.product_id}`}
                          onClick={() => handleProductClick(p)}
                          className="group relative flex flex-col bg-card/60 border border-border/40 rounded-xl overflow-hidden hover:border-emerald-500/50 hover:shadow-xl hover:shadow-emerald-500/5 transition-all animate-in fade-in zoom-in-95 active:scale-95"
                        >
                          {/* Low Stock Badge */}
                          {p.stock <= p.reorder_level && (
                            <div className="absolute top-2 right-2 z-10">
                              <Badge
                                variant="destructive"
                                className="h-4 px-1 text-[8px] uppercase font-bold"
                              >
                                Low Stock
                              </Badge>
                            </div>
                          )}

                          <div className="aspect-square bg-muted/30 flex items-center justify-center relative group-hover:bg-emerald-500/5 transition-colors overflow-hidden">
                            <Package className="w-8 h-8 text-muted-foreground opacity-20 group-hover:opacity-40 transition-opacity" />
                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all bg-background/40 backdrop-blur-[2px] translate-y-2 group-hover:translate-y-0">
                              <Plus className="w-6 h-6 text-emerald-500" />
                            </div>
                          </div>

                          <div className="p-2.5 text-left bg-card group-hover:bg-emerald-500/5 transition-colors">
                            <h3 className="text-[11px] font-bold truncate group-hover:text-emerald-500 transition-colors uppercase tracking-tight leading-tight mb-0.5">
                              {p.product_name}
                            </h3>
                            <div className="flex items-center justify-between mt-1">
                              <span className="text-sm font-black text-foreground">
                                ${p.retail_price.toFixed(2)}
                              </span>
                              <div className="w-5 h-5 rounded-lg bg-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white transition-all shadow-sm">
                                <Plus className="w-3 h-3" />
                              </div>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>
          </Card>
        </div>

        {/* Right Sidebar: Cart & Session - True Full Height */}
        <div className="w-96 flex flex-col overflow-hidden shrink-0">
          <Card className="flex-1 overflow-hidden border-border/40 shadow-2xl flex flex-col bg-card/60 backdrop-blur-xl rounded-xl">
            <CardHeader className="p-4 border-b bg-muted/20">
              <div className="flex items-center justify-between mb-3">
                <CardTitle className="text-base flex items-center font-black uppercase tracking-tight">
                  <ShoppingCart className="w-4 h-4 mr-2 text-emerald-500" />
                  Current Order
                </CardTitle>
                <div className="flex items-center gap-2">
                  {heldCart && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 px-2 text-[9px] font-black border-purple-500/30 bg-purple-500/5 text-purple-600 hover:bg-purple-500/10 animate-pulse"
                      onClick={() => {
                        const resumed = resumeHeldCart();
                        if (resumed) {
                          setSelectedCustomer(resumed.customer);
                          toast.success("Transaction resumed");
                        }
                      }}
                    >
                      RESUME
                    </Button>
                  )}
                  <Badge
                    variant="secondary"
                    className="px-2 py-0.5 text-[10px] font-black"
                  >
                    {items.length}
                  </Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0 flex-1 overflow-hidden bg-background/10">
              <ScrollArea className="h-full">
                {items.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-muted-foreground/20 p-12 text-center select-none">
                    <div className="w-16 h-16 rounded-full bg-muted/10 flex items-center justify-center mb-4 border border-dashed border-border/40">
                      <ShoppingCart className="w-8 h-8 opacity-20" />
                    </div>
                    <p className="text-xs font-black uppercase tracking-widest opacity-30">
                      Register Ready
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border/5">
                    {items.map((item) => (
                      <div
                        key={`${item.product_id}-${item.variant_id || 'base'}`}
                        className="p-3 group hover:bg-emerald-500/5 transition-colors flex items-center gap-3 border-l-2 border-transparent hover:border-emerald-500/40"
                      >
                        <div className="w-8 h-8 rounded-lg bg-muted/30 flex items-center justify-center shrink-0 group-hover:bg-emerald-500/10 transition-colors">
                          <Package className="w-4 h-4 text-muted-foreground group-hover:text-emerald-500 transition-colors" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-col">
                            <span className="text-xs font-black uppercase tracking-tight">
                              {item.name}
                            </span>
                            {item.variant_name && (
                              <span className="text-[10px] text-muted-foreground uppercase opacity-70">
                                {item.variant_name}
                              </span>
                            )}
                            <span className="text-[10px] text-muted-foreground italic">
                              {item.sku}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[9px] text-muted-foreground font-black tabular-nums">
                              ${item.price.toFixed(2)}
                            </span>
                            <Badge
                              variant="outline"
                              className="h-3 px-1 text-[7px] font-mono text-muted-foreground/60 border-border/20"
                            >
                              {item.sku}
                            </Badge>
                          </div>
                        </div>

                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 rounded-lg"
                              onClick={() =>
                                updateQuantity(item.product_id, item.variant_id, item.quantity - 1)
                              }
                            >
                              <X className="w-3 h-3 hover:text-destructive transition-colors" />
                            </Button>
                            <span className="w-6 text-center text-xs font-black">
                              {item.quantity}
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 rounded-lg"
                              onClick={() =>
                                updateQuantity(item.product_id, item.variant_id, item.quantity + 1)
                              }
                            >
                              <Plus className="w-3 h-3 text-emerald-500" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-xs font-black">
                          ${(item.price * item.quantity).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10 rounded-lg animate-in fade-in zoom-in duration-200"
                            onClick={() => removeItem(item.product_id, item.variant_id)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </TableCell>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>

            <CardFooter className="flex flex-col gap-3 p-4 bg-muted/10 border-t border-border/40 backdrop-blur-md">
              <div className="w-full space-y-1.5 px-1">
                <div className="flex justify-between text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                  <span>Subtotal</span>
                  <span className="text-foreground">
                    ${totals.subtotal.toFixed(2)}
                  </span>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between text-[9px] font-black text-emerald-500 uppercase tracking-widest">
                    <span>Discount</span>
                    <span>-${totals.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                  <span>Tax</span>
                  <span className="text-foreground">
                    ${totals.tax.toFixed(2)}
                  </span>
                </div>
                <Separator className="bg-border/20 my-1" />
                <div className="flex justify-between items-baseline pt-1">
                  <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Due
                  </span>
                  <span className="text-3xl font-black text-emerald-500 tracking-tighter tabular-nums">
                    ${totals.total.toFixed(2)}
                  </span>
                </div>
              </div>

              {checkoutPhase === "cart" ? (
                <div className="flex flex-col gap-2 w-full pt-2">
                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      variant="outline"
                      className="h-9 font-bold border-border/40 hover:bg-destructive/10 hover:text-destructive rounded-lg gap-1.5"
                      disabled={items.length === 0}
                      onClick={() => {
                        clearCart();
                        toast.success("Cart cleared");
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="uppercase tracking-widest text-[9px]">
                        Clear
                      </span>
                    </Button>
                    <Button
                      variant="outline"
                      className="h-9 font-bold border-border/40 hover:bg-purple-500/10 hover:text-purple-600 rounded-lg gap-1.5"
                      disabled={items.length === 0}
                      onClick={() => {
                        holdCurrentCart(selectedCustomer);
                        toast.success("Transaction parked");
                      }}
                    >
                      <Pause className="w-3.5 h-3.5" />
                      <span className="uppercase tracking-widest text-[9px]">
                        Hold
                      </span>
                    </Button>
                    <Button
                      variant="outline"
                      className="h-9 font-bold border-border/40 hover:bg-blue-500/10 hover:text-blue-600 rounded-lg gap-1.5"
                      disabled={items.length === 0 || isProcessing}
                      onClick={handleSaveQuotation}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span className="uppercase tracking-widest text-[9px]">
                        Quote
                      </span>
                    </Button>
                  </div>
                  <Button
                    className="h-12 text-xs font-black bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-500/10 rounded-xl group"
                    disabled={items.length === 0 || isProcessing}
                    onClick={() => setIsCheckoutDialogOpen(true)}
                  >
                    <CreditCard className="w-4 h-4 mr-2" />
                    COMPLETE PURCHASE
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-3 w-full pt-2 animate-in slide-in-from-right-4">
                  <Button
                    variant="ghost"
                    className="h-8 w-full text-muted-foreground hover:text-destructive flex items-center justify-center gap-1.5 font-black uppercase text-[8px] border border-transparent hover:border-destructive/10"
                    onClick={() => setCheckoutPhase("cart")}
                  >
                    <ArrowLeft className="w-3 h-3" />
                    Back to Cart
                  </Button>
                </div>
              )}
            </CardFooter>
          </Card>
        </div>
      </div>

      {/* Manual Discount Dialog */}
      <Dialog
        open={isDiscountDialogOpen}
        onOpenChange={setIsDiscountDialogOpen}
      >
        <DialogContent className="sm:max-w-[400px] bg-card border-border/40">
          <DialogHeader>
            <DialogTitle className="text-xl font-black uppercase tracking-tight">
              Apply Manual Discount
            </DialogTitle>
          </DialogHeader>
          <div className="py-6 space-y-4">
            <div className="grid gap-2">
              <Label
                htmlFor="discountValue"
                className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground"
              >
                Discount Amount ($)
              </Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="discountValue"
                  type="number"
                  placeholder="0.00"
                  className="pl-9 h-12 text-lg font-black bg-background/50 border-border/60"
                  value={manualDiscountInput}
                  onChange={(e) => setManualDiscountInput(e.target.value)}
                  autoFocus
                />
              </div>
              <p className="text-[10px] text-muted-foreground italic mt-2">
                This will be subtracted directly from the subtotal.
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="ghost"
              className="font-bold text-xs uppercase tracking-widest"
              onClick={() => setIsDiscountDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 font-bold px-8 h-12 uppercase text-xs tracking-widest"
              onClick={() => {
                const amount = parseFloat(manualDiscountInput);
                setManualDiscount(isNaN(amount) ? 0 : amount);
                setIsDiscountDialogOpen(false);
                toast.success(
                  `Manual discount of $${amount.toFixed(2)} applied`,
                );
              }}
            >
              Apply Reduction
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Gift Card Dialog Re-integrated */}
      <Dialog open={isGCPaymentOpen} onOpenChange={setIsGCPaymentOpen}>
        <DialogContent className="sm:max-w-[425px] bg-card border-border/40">
          <DialogHeader>
            <DialogTitle className="text-xl font-black uppercase tracking-tight">
              Gift Card Payment
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-6 py-4">
            <div className="grid gap-2">
              <Label
                htmlFor="gcNumber"
                className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground"
              >
                Card Code
              </Label>
              <div className="flex gap-2">
                <Input
                  id="gcNumber"
                  placeholder="GC-XXXXXXXXXXXX"
                  value={giftCardCode}
                  onChange={(e) => setGiftCardCode(e.target.value)}
                  className="font-mono h-11 bg-background/50"
                  autoFocus
                />
                <Button
                  variant="secondary"
                  className="h-11 px-6"
                  onClick={handleCheckGiftCard}
                  disabled={giftCardLoading}
                >
                  {giftCardLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Verify"
                  )}
                </Button>
              </div>
            </div>
            {activeGiftCard && (
              <div className="bg-emerald-500/10 p-5 rounded-2xl border border-emerald-500/20 animate-in fade-in zoom-in-95">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] uppercase font-bold text-emerald-600/70 tracking-widest">
                    Available Credit
                  </span>
                  <span className="text-2xl font-black text-emerald-600 tracking-tighter">
                    ${activeGiftCard.current_balance.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-3 border-t border-emerald-500/10 pt-3">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                    Charge Amount
                  </span>
                  <span className="text-lg font-bold tracking-tight">
                    ${totals.total.toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="ghost"
              className="font-bold text-xs uppercase tracking-widest"
              onClick={() => setIsGCPaymentOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 font-bold px-8 h-11 uppercase text-xs tracking-widest shadow-xl shadow-emerald-500/10"
              disabled={
                !activeGiftCard ||
                activeGiftCard.current_balance < totals.total ||
                isProcessing
              }
              onClick={() => handleCompleteSale("gift_card")}
            >
              Confirm & Charge
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unified Checkout Dialog */}
      <Dialog
        open={isCheckoutDialogOpen}
        onOpenChange={setIsCheckoutDialogOpen}
      >
        <DialogContent className="sm:max-w-[500px] bg-card border-border/40 p-0 overflow-hidden rounded-2xl shadow-2xl">
          <DialogHeader className="p-0">
            <div className="bg-emerald-600 p-6 text-white">
              <DialogTitle className="text-[10px] uppercase font-black tracking-widest opacity-80 leading-none">
                Total Amount Due
              </DialogTitle>
              <div className="text-5xl font-black tracking-tighter mt-1">
                ${totals.total.toFixed(2)}
              </div>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-6">
            {/* Customer Lookup Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-[10px] uppercase font-black tracking-widest text-muted-foreground">
                  Customer Selection
                </Label>
                {selectedCustomer && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[9px] font-bold text-red-500 hover:text-red-600 p-0"
                    onClick={() => {
                      setSelectedCustomer(null);
                      setCustomerSearch("");
                    }}
                  >
                    Remove Customer
                  </Button>
                )}
              </div>

              {!selectedCustomer ? (
                <div className="space-y-2">
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by phone number..."
                      className="h-11 pl-9 text-sm bg-background border-border/60 rounded-xl"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (customerResults.length === 1) {
                            setSelectedCustomer(customerResults[0]);
                            setCustomerSearch("");
                          } else if (
                            customerResults.length === 0 &&
                            customerSearch.length > 2
                          ) {
                            handleAutoCreateCustomer(customerSearch);
                          }
                        }
                      }}
                    />
                    {customerSearch.length > 1 && (
                      <div className="absolute left-0 right-0 top-full mt-2 space-y-1 max-h-[150px] overflow-auto rounded-xl border border-border/40 bg-background/95 p-1 z-50 shadow-lg shadow-emerald-500/10 backdrop-blur-sm">
                        {customerLoading ? (
                          <div className="p-4 text-center">
                            <Loader2 className="w-4 h-4 animate-spin mx-auto opacity-40" />
                          </div>
                        ) : customerResults.length > 0 ? (
                          customerResults.map((c) => (
                            <button
                              key={c.customer_id}
                              className="w-full flex items-center justify-between p-2.5 text-left hover:bg-emerald-500/10 rounded-lg transition-colors group"
                              onClick={() => {
                                setSelectedCustomer(c);
                                setCustomerSearch("");
                              }}
                            >
                              <div className="flex flex-col">
                                <span className="text-xs font-black uppercase tracking-tight group-hover:text-emerald-600">
                                  {c.first_name} {c.last_name}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                  {c.phone}
                                </span>
                              </div>
                              <div className="bg-emerald-500/10 px-2 py-0.5 rounded text-[8px] font-black text-emerald-600 uppercase">
                                Select
                              </div>
                            </button>
                          ))
                        ) : (
                          <div className="p-2 space-y-2">
                            <p className="text-[10px] text-muted-foreground text-center py-2">
                              No customer found with this number
                            </p>
                            <Button
                              className="w-full bg-emerald-600 hover:bg-emerald-700 h-9 text-[10px] font-black uppercase tracking-widest rounded-lg"
                              onClick={() =>
                                handleAutoCreateCustomer(customerSearch)
                              }
                            >
                              <UserPlus className="w-3.5 h-3.5 mr-2" />
                              Quick Add New Customer
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center">
                      <User className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-black uppercase tracking-tight text-emerald-700">
                        {selectedCustomer.first_name}{" "}
                        {selectedCustomer.last_name}
                      </span>
                      <span className="text-[11px] font-bold text-emerald-600/60 ">
                        {selectedCustomer.phone}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[9px] font-black uppercase tracking-widest text-emerald-600/40">
                      Points Balance
                    </span>
                    <span className="text-sm font-black text-emerald-600">
                      {selectedCustomer.points_balance || 0}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <Separator className="opacity-40" />
            {/* Payment Methods Grid */}
            <div className="grid grid-cols-5 gap-2">
              {[
                { id: "cash", icon: Banknote, label: "Cash" },
                { id: "card", icon: CreditCard, label: "Card" },
                { id: "upi", icon: Smartphone, label: "UPI" },
                { id: "gift_card", icon: Tag, label: "Gift" },
                { id: "points", icon: Sparkles, label: "Points" },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setSelectedPaymentMethod(m.id);
                    if (m.id === "gift_card") setIsGCPaymentOpen(true);
                  }}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all
                        ${selectedPaymentMethod === m.id ? "ring-2 ring-emerald-500 scale-[1.02] bg-emerald-50 border-emerald-500/20" : "hover:bg-muted/50 border-border/40"}
                    `}
                >
                  <m.icon
                    className={`w-5 h-5 mb-1.5 ${selectedPaymentMethod === m.id ? "text-emerald-600" : "text-muted-foreground"}`}
                  />
                  <span className="text-[9px] font-black uppercase tracking-tight">
                    {m.label}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-9 text-[9px] font-black uppercase tracking-widest border-dashed border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/5"
                onClick={() => setIsDiscountDialogOpen(true)}
              >
                <Ticket className="w-3.5 h-3.5 mr-1.5" />
                Apply Coupon / Discount
              </Button>
            </div>

            {/* Calculation Section */}
            <div className="space-y-4 pt-2">
              <div className="grid gap-1.5">
                <Label className="text-[10px] uppercase font-black tracking-widest text-muted-foreground">
                  Amount Provided
                </Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="number"
                    placeholder="0.00"
                    className="h-12 pl-9 text-xl font-black bg-background border-border/60 rounded-xl"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    disabled={selectedPaymentMethod !== "cash"}
                  />
                </div>
                {selectedPaymentMethod === "gift_card" && !activeGiftCard && (
                  <p className="text-[10px] text-orange-500 font-bold uppercase animate-pulse">
                    Verify Gift Card First
                  </p>
                )}
                {selectedPaymentMethod === "gift_card" && activeGiftCard && (
                  <div className="flex justify-between items-center text-[10px] bg-emerald-500/5 p-2 rounded-lg border border-emerald-500/10">
                    <span className="text-emerald-600 font-black uppercase">
                      Card Balance: ${activeGiftCard.current_balance.toFixed(2)}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-5 text-[8px] font-black"
                      onClick={() => setIsGCPaymentOpen(true)}
                    >
                      Change Card
                    </Button>
                  </div>
                )}
              </div>

              <div className="bg-muted/30 p-4 rounded-xl space-y-2 border border-border/40">
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="text-foreground">
                    ${totals.subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <span>Tax</span>
                  <span className="text-foreground">
                    ${totals.tax.toFixed(2)}
                  </span>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-emerald-500">
                    <span>Savings</span>
                    <span>-${totals.discount.toFixed(2)}</span>
                  </div>
                )}
                <Separator className="bg-border/20 my-2" />
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-black uppercase tracking-widest">
                    Change Due
                  </span>
                  <span className="text-2xl font-black text-emerald-600 tracking-tighter">
                    $
                    {selectedPaymentMethod === "cash"
                      ? Math.max(
                          0,
                          parseFloat(amountPaid || "0") - totals.total,
                        ).toFixed(2)
                      : "0.00"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="p-6 pt-0 gap-3">
            <Button
              variant="ghost"
              className="flex-1 font-black uppercase tracking-widest text-xs h-12"
              onClick={() => setIsCheckoutDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 font-black uppercase tracking-widest text-xs h-12 shadow-xl shadow-emerald-500/20 rounded-xl"
              disabled={
                isProcessing ||
                (selectedPaymentMethod === "cash" &&
                  parseFloat(amountPaid || "0") < totals.total) ||
                (selectedPaymentMethod === "gift_card" &&
                  (!activeGiftCard ||
                    activeGiftCard.current_balance < totals.total)) ||
                !hasCustomerPhone
              }
              onClick={() => handleCompleteSale(selectedPaymentMethod)}
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mr-2" />
              )}
              Finalize Sale
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Variant Selection Dialog */}
      <Dialog open={isVariantDialogOpen} onOpenChange={setIsVariantDialogOpen}>
        <DialogContent className="max-w-xl bg-background border-border/40 shadow-xl">
          <DialogHeader className="border-b border-border/40 pb-4">
            <DialogTitle className="flex items-center justify-between">
              <span className="text-lg font-black uppercase tracking-tight">
                Select Variant
              </span>
              {selectedProductForVariants && (
                <Badge variant="outline" className="text-xs font-mono ml-4">
                  {selectedProductForVariants.product_name}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>
          
          <div className="grid grid-cols-1 gap-4 py-4 max-h-[60vh] overflow-y-auto">
             {(!productVariants || productVariants.length === 0) ? (
                <div className="flex flex-col items-center justify-center p-8 text-muted-foreground/50">
                   <Loader2 className="w-8 h-8 animate-spin mb-4" />
                   <p className="text-xs font-bold uppercase tracking-widest">Loading Variants...</p>
                </div>
             ) : (
                <div className="grid grid-cols-2 gap-3">
                   {productVariants.map((variant) => (
                      <button
                        key={variant.variant_id}
                        disabled={variant.stock <= 0}
                        onClick={() => {
                           if (!selectedProductForVariants) return;
                           addItem({
                              product_id: selectedProductForVariants.product_id,
                              variant_id: variant.variant_id,
                              variant_name: variant.variant_name,
                              sku: variant.variant_sku,
                              name: selectedProductForVariants.product_name,
                              price: Number(variant.retail_price) > 0 ? Number(variant.retail_price) : Number(selectedProductForVariants.retail_price),
                              quantity: 1,
                              tax_rate: selectedProductForVariants.tax_rate
                           });
                           setIsVariantDialogOpen(false);
                           setSearchQuery("");
                           setProductResults([]);
                           toast.success(`Added ${variant.variant_name}`);
                        }}
                        className={`
                           relative group flex flex-col p-4 rounded-xl border transition-all text-left
                           ${variant.stock > 0 
                              ? "hover:border-emerald-500/50 hover:bg-emerald-500/5 cursor-pointer bg-card" 
                              : "opacity-60 grayscale cursor-not-allowed bg-muted/20 border-border/20"}
                        `}
                      >
                         <div className="font-bold text-sm mb-1 truncate w-full" title={variant.variant_name}>{variant.variant_name}</div>
                         <div className="text-[10px] text-muted-foreground font-mono mb-3">{variant.variant_sku}</div>
                         
                         <div className="mt-auto flex items-center justify-between w-full">
                            <Badge variant={variant.stock > 0 ? "secondary" : "destructive"} className="text-[9px] font-black h-5 px-1.5">
                               {variant.stock > 0 ? `${variant.stock} In Stock` : "Out of Stock"}
                            </Badge>
                            <span className="font-black text-sm tracking-tight text-emerald-600">
                               ${(Number(variant.retail_price) > 0 ? Number(variant.retail_price) : Number(selectedProductForVariants?.retail_price || 0)).toFixed(2)}
                            </span>
                         </div>
                      </button>
                   ))}
                </div>
             )}
          </div>
          
          <DialogFooter className="border-t border-border/40 pt-4">
             <Button variant="ghost" onClick={() => setIsVariantDialogOpen(false)} className="font-bold text-xs uppercase tracking-widest">
                Cancel
             </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Shortcuts Help Modal */}
      <ShortcutsHelpModal 
        open={isShortcutsHelpOpen} 
        onOpenChange={setIsShortcutsHelpOpen}
        currentContext={checkoutPhase}
      />
    </div>
  );
}

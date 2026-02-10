"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { select, execute } from "@/lib/database";
import { Printer, ReceiptText, Eye } from "lucide-react";

interface StoreInfo {
  name: string;
  address: string;
  city: string;
  postal_code: string;
  phone: string;
  email: string;
}

interface PosSettings {
  settings_id: number;
  store_id: number;
  printer_paper_width_mm: number;
  font_scale: number;
  margin_top_mm: number;
  margin_bottom_mm: number;
  layout_style: string;
  header_text: string | null;
  footer_text: string | null;
  logo_url: string | null;
  item_columns: string | null;
  include_barcode: number;
  include_qr: number;
  show_store_info?: number;
  show_customer_info?: number;
  show_cashier?: number;
  show_order_number?: number;
  return_policy?: string | null;
  custom_sections?: string | null;
  content_spacing_mm?: number;
  section_spacing_mm?: number;
  item_row_padding_px?: number;
  separator_style?: string | null;
  separator_thickness?: number;
}

export default function ReceiptSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [store, setStore] = useState<StoreInfo | null>(null);
  const [settings, setSettings] = useState<PosSettings | null>(null);
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);

  const [form, setForm] = useState({
    paperWidth: 80,
    fontScale: 0.75,
    marginTop: 5,
    marginBottom: 5,
    layoutStyle: "compact",
    headerText: "Thanks for shopping!",
    footerText: "THANK YOU",
    logoUrl: "",
    includeBarcode: true,
    includeQr: false,
    printAsPdf: true,
    showStoreInfo: true,
    showCustomerInfo: true,
    showCashier: true,
    showOrderNumber: true,
    returnPolicy: "",
    contentSpacingMm: 1,
    sectionSpacingMm: 2,
    itemRowPaddingPx: 2,
    separatorStyle: "dashed",
    separatorThickness: 1,
    customSections: [] as Array<{
      id: string;
      title: string;
      content: string;
      align: "left" | "center" | "right";
      size: "small" | "normal" | "large";
      bold: boolean;
      italic: boolean;
      position:
        | "before_header"
        | "after_header"
        | "before_items"
        | "after_items"
        | "before_totals"
        | "after_totals"
        | "before_footer"
        | "after_footer";
      borderTop: boolean;
      borderBottom: boolean;
      paddingPx?: number;
    }>,
    cols: {
      quantity: true,
      sku: true,
      rate: true,
      price: true,
      tax: false,
      discount: true,
    },
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [storeData] = await select<any>(`
           SELECT name, address_line1 as address, city, postal_code, phone, email 
           FROM stores WHERE store_id = 1
         `);
        if (storeData) {
          setStore(storeData as StoreInfo);
        }

        let settingsData: PosSettings | undefined;
        try {
          [settingsData] = await select<PosSettings>(`
            SELECT * FROM pos_settings WHERE store_id = 1 LIMIT 1
          `);
        } catch {
          await execute(`
            CREATE TABLE IF NOT EXISTS pos_settings (
              settings_id INTEGER PRIMARY KEY AUTOINCREMENT,
              store_id INTEGER NOT NULL,
              printer_paper_width_mm INTEGER DEFAULT 80,
              font_scale DECIMAL(3,2) DEFAULT 1.0,
              margin_top_mm INTEGER DEFAULT 5,
              margin_bottom_mm INTEGER DEFAULT 5,
              layout_style VARCHAR(50) DEFAULT 'compact',
              header_text TEXT,
              footer_text TEXT,
              logo_url TEXT,
              item_columns TEXT,
              include_barcode BOOLEAN DEFAULT 0,
              include_qr BOOLEAN DEFAULT 0,
              print_to_pdf BOOLEAN DEFAULT 1,
              show_store_info BOOLEAN DEFAULT 1,
              show_customer_info BOOLEAN DEFAULT 1,
              show_cashier BOOLEAN DEFAULT 1,
              show_order_number BOOLEAN DEFAULT 1,
              return_policy TEXT,
              custom_sections TEXT,
              content_spacing_mm INTEGER DEFAULT 2,
              section_spacing_mm INTEGER DEFAULT 3,
              item_row_padding_px INTEGER DEFAULT 4,
              separator_style VARCHAR(20) DEFAULT 'dashed',
              separator_thickness INTEGER DEFAULT 1,
              updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
          `);
          await execute(`
            INSERT INTO pos_settings (store_id) VALUES (1)
          `);
          [settingsData] = await select<PosSettings>(`
            SELECT * FROM pos_settings WHERE store_id = 1 LIMIT 1
          `);
        }

        if (!settingsData) {
          await execute(`
             INSERT INTO pos_settings (store_id) VALUES (1)
           `);
          [settingsData] = await select<PosSettings>(`
             SELECT * FROM pos_settings WHERE store_id = 1 LIMIT 1
           `);
        }

        setSettings(settingsData);

        const cols = settingsData.item_columns
          ? JSON.parse(settingsData.item_columns)
          : {};
        const sections = settingsData.custom_sections
          ? JSON.parse(settingsData.custom_sections)
          : [];
        setForm({
          paperWidth: settingsData.printer_paper_width_mm || 80,
          fontScale: settingsData.font_scale || 0.75,
          marginTop: settingsData.margin_top_mm || 5,
          marginBottom: settingsData.margin_bottom_mm || 5,
          layoutStyle: settingsData.layout_style || "compact",
          headerText: settingsData.header_text || "",
          footerText: settingsData.footer_text || "",
          logoUrl: settingsData.logo_url || "",
          includeBarcode: !!settingsData.include_barcode,
          includeQr: !!settingsData.include_qr,
          printAsPdf: (settingsData as any).print_to_pdf === 0 ? false : true,
          showStoreInfo: settingsData.show_store_info === 0 ? false : true,
          showCustomerInfo:
            settingsData.show_customer_info === 0 ? false : true,
          showCashier: settingsData.show_cashier === 0 ? false : true,
          showOrderNumber: settingsData.show_order_number === 0 ? false : true,
          returnPolicy: settingsData.return_policy || "",
          contentSpacingMm: settingsData.content_spacing_mm ?? 1,
          sectionSpacingMm: settingsData.section_spacing_mm ?? 2,
          itemRowPaddingPx: settingsData.item_row_padding_px ?? 2,
          separatorStyle: settingsData.separator_style || "dashed",
          separatorThickness: settingsData.separator_thickness ?? 1,
          customSections: sections,
          cols: {
            quantity: cols.quantity ?? true,
            sku: cols.sku ?? true,
            rate: cols.rate ?? true,
            price: cols.price ?? true,
            tax: cols.tax ?? false,
            discount: cols.discount ?? true,
          },
        });
      } catch (e) {
        console.error("Failed to load receipt settings", e);
        toast.error("Failed to load receipt settings");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const sample = useMemo(() => {
    return {
      orderNumber: "IN001",
      date: new Date().toLocaleString(),
      cashier: "Cashier Name",
      customer: "9876543210",
      items: [
        {
          name: "Asdfskjdahfshfsddfas",
          sku: "SKU-001",
          qty: 1,
          unit: "Pcs",
          price: 100.0,
          tax: 0,
          discount: 0,
        },
        {
          name: "Product Item Name Two",
          sku: "SKU-002",
          qty: 2,
          unit: "Pcs",
          price: 50.0,
          tax: 0,
          discount: 10,
        },
        {
          name: "Third Product Name",
          sku: "SKU-003",
          qty: 3,
          unit: "Pcs",
          price: 25.0,
          tax: 0,
          discount: 0,
        },
      ],
    };
  }, []);

  const totals = useMemo(() => {
    const subtotal = sample.items.reduce((s, i) => s + i.qty * i.price, 0);
    const discount = sample.items.reduce((s, i) => s + i.discount, 0);
    const tax = sample.items.reduce((s, i) => s + i.tax, 0);
    const total = subtotal - discount + tax;
    return { subtotal, discount, tax, total };
  }, [sample]);

  const currencySign = "₹";
  const displayDate = useMemo(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())},${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }, []);

  const renderSections = (
    position:
      | "before_header"
      | "after_header"
      | "before_items"
      | "after_items"
      | "before_totals"
      | "after_totals"
      | "before_footer"
      | "after_footer",
  ) => {
    return (form.customSections || [])
      .filter((s) => s.position === position)
      .map((s) => {
        const alignClass =
          s.align === "left"
            ? "text-left"
            : s.align === "right"
              ? "text-right"
              : "text-center";
        const sizeClass =
          s.size === "small"
            ? "text-[0.65rem]"
            : s.size === "large"
              ? "text-[0.85rem]"
              : "text-[0.75rem]";
        const weightClass = s.bold ? "font-semibold" : "";
        const italicClass = s.italic ? "italic" : "";
        const topBorder =
          s.borderTop && form.separatorStyle !== "none"
            ? form.separatorStyle === "bold"
              ? "border-t-2 border-black"
              : "border-t border-black"
            : "";
        const bottomBorder =
          s.borderBottom && form.separatorStyle !== "none"
            ? form.separatorStyle === "bold"
              ? "border-b-2 border-black"
              : "border-b border-black"
            : "";
        const dashClass =
          form.separatorStyle === "dashed" ? "border-dashed" : "";
        return (
          <div
            key={s.id}
            className={`${alignClass} ${sizeClass} ${weightClass} ${italicClass} ${topBorder} ${bottomBorder} ${dashClass}`}
            style={{
              marginTop: `${form.sectionSpacingMm}mm`,
              marginBottom: `${form.sectionSpacingMm}mm`,
              padding: `${s.paddingPx ?? 2}px`,
            }}
          >
            {s.title ? <div className="mb-1">{s.title}</div> : null}
            {s.content ? <div>{s.content}</div> : null}
          </div>
        );
      });
  };

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      try {
        const cols = await select<any>("PRAGMA table_info(pos_settings)");
        const names: string[] = (cols || []).map((c: any) => c.name);
        const ensure = async (name: string, ddl: string) => {
          if (!names.includes(name)) {
            try {
              await execute(
                `ALTER TABLE pos_settings ADD COLUMN ${name} ${ddl}`,
              );
            } catch {}
          }
        };
        await ensure("include_barcode", "BOOLEAN DEFAULT 1");
        await ensure("include_qr", "BOOLEAN DEFAULT 0");
        await ensure("print_to_pdf", "BOOLEAN DEFAULT 1");
        await ensure("show_store_info", "BOOLEAN DEFAULT 1");
        await ensure("show_customer_info", "BOOLEAN DEFAULT 1");
        await ensure("show_cashier", "BOOLEAN DEFAULT 1");
        await ensure("show_order_number", "BOOLEAN DEFAULT 1");
        await ensure("return_policy", "TEXT");
        await ensure("custom_sections", "TEXT");
        await ensure("content_spacing_mm", "INTEGER DEFAULT 2");
        await ensure("section_spacing_mm", "INTEGER DEFAULT 3");
        await ensure("item_row_padding_px", "INTEGER DEFAULT 4");
        await ensure("separator_style", "VARCHAR(20) DEFAULT 'dashed'");
        await ensure("separator_thickness", "INTEGER DEFAULT 1");
      } catch {}

      const itemColumnsJson = JSON.stringify(form.cols);
      const customSectionsJson = JSON.stringify(form.customSections || []);
      await execute(
        `UPDATE pos_settings SET 
           printer_paper_width_mm = ?, font_scale = ?, margin_top_mm = ?, margin_bottom_mm = ?, 
           layout_style = ?, header_text = ?, footer_text = ?, logo_url = ?, item_columns = ?, 
           include_barcode = ?, include_qr = ?, print_to_pdf = ?, 
           show_store_info = ?, show_customer_info = ?, show_cashier = ?, show_order_number = ?, 
           return_policy = ?, 
           custom_sections = ?, content_spacing_mm = ?, section_spacing_mm = ?, 
           item_row_padding_px = ?, separator_style = ?, separator_thickness = ?, 
           updated_at = CURRENT_TIMESTAMP
          WHERE settings_id = ?`,
        [
          form.paperWidth,
          form.fontScale,
          form.marginTop,
          form.marginBottom,
          form.layoutStyle,
          form.headerText,
          form.footerText,
          form.logoUrl || null,
          itemColumnsJson,
          form.includeBarcode ? 1 : 0,
          form.includeQr ? 1 : 0,
          form.printAsPdf ? 1 : 0,
          form.showStoreInfo ? 1 : 0,
          form.showCustomerInfo ? 1 : 0,
          form.showCashier ? 1 : 0,
          form.showOrderNumber ? 1 : 0,
          form.returnPolicy || null,
          customSectionsJson,
          form.contentSpacingMm,
          form.sectionSpacingMm,
          form.itemRowPaddingPx,
          form.separatorStyle,
          form.separatorThickness,
          settings.settings_id,
        ],
      );
      toast.success("Receipt settings saved");
    } catch (e) {
      console.error("Save failed", e);
      toast.error("Failed to save receipt settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Eye className="w-6 h-6 text-emerald-500 animate-pulse" />
      </div>
    );
  }

  const handlePrintTest = async () => {
    try {
      setPrinting(true);
      setPrintError(null);
      const container = document.querySelector(
        "[data-preview-root='receipt']",
      ) as HTMLElement | null;
      if (!container) {
        setPrintError("Preview not found");
        setPrinting(false);
        return;
      }
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = `${form.paperWidth}mm`;
      iframe.style.height = "0";
      iframe.style.visibility = "hidden";
      document.body.appendChild(iframe);
      const doc =
        iframe.contentDocument || iframe.contentWindow?.document || null;
      if (!doc) {
        setPrintError("Print frame not available");
        document.body.removeChild(iframe);
        setPrinting(false);
        return;
      }
      const headAssets = Array.from(
        document.head.querySelectorAll('link[rel="stylesheet"], style'),
      )
        .map((el) => el.outerHTML)
        .join("");
      const extraStyles = `
        <style>
          html, body { margin: 0; padding: 0; }
          @page { size: ${form.paperWidth}mm auto; margin: 0; }
        </style>
      `;
      doc.open();
      doc.write(
        `<html><head>${headAssets}${extraStyles}</head><body>${container.innerHTML}</body></html>`,
      );
      doc.close();
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } finally {
          setTimeout(() => {
            document.body.removeChild(iframe);
            setPrinting(false);
          }, 500);
        }
      };
    } catch {
      setPrintError("Print failed");
      setPrinting(false);
    }
  };

  // Grid template based on paper width
  const gridTemplate =
    form.paperWidth === 80 ? "5.5fr 1fr 1.5fr 2fr" : "4.5fr 1fr 2fr 2.5fr";

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Receipt & Printer Settings
        </h1>
        <p className="text-muted-foreground">
          Configure paper size, layout, and data for POS receipts.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Card className="bg-card/50 border-border/40">
          <CardHeader>
            <div className="flex items-center space-x-2">
              <Printer className="w-5 h-5 text-emerald-500" />
              <CardTitle>Printer & Layout</CardTitle>
            </div>
            <CardDescription>
              Control paper width, margins, font scale, and style.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Logo / Image</Label>
                <div
                  className={`border rounded-md p-3 text-xs text-muted-foreground cursor-pointer ${
                    isDragging ? "border-emerald-500 bg-emerald-500/5" : ""
                  }`}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDragging(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    try {
                      e.dataTransfer.dropEffect = "copy";
                    } catch {}
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDragging(false);
                  }}
                  onDrop={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDragging(false);
                    const dt = e.dataTransfer;
                    let file: File | null = null;
                    if (dt.files && dt.files.length > 0) {
                      file = dt.files[0];
                    } else if (dt.items && dt.items.length > 0) {
                      const item = Array.from(dt.items).find(
                        (i) => i.kind === "file",
                      );
                      file = item ? item.getAsFile() : null;
                    }
                    if (!file || !(file.type || "").startsWith("image/"))
                      return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      setForm({ ...form, logoUrl: String(reader.result) });
                    };
                    reader.readAsDataURL(file);
                  }}
                  onClick={() => {
                    fileInputRef.current?.click();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  aria-label="Upload logo image"
                >
                  <div className="flex items-center justify-between">
                    <span>Click or drop image to upload</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          setForm({ ...form, logoUrl: String(reader.result) });
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </div>
                  {form.logoUrl && (
                    <div className="mt-2 flex items-center gap-2">
                      <img
                        src={form.logoUrl}
                        alt="Logo Preview"
                        className="h-12 w-auto object-contain border rounded"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(ev) => {
                          ev.preventDefault();
                          ev.stopPropagation();
                          setForm({ ...form, logoUrl: "" });
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Paper Width</Label>
                <Select
                  value={String(form.paperWidth)}
                  onValueChange={(v) =>
                    setForm({ ...form, paperWidth: parseInt(v) })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select width" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="58">58 mm (Thermal)</SelectItem>
                    <SelectItem value="80">80 mm (Thermal)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Font Scale</Label>
                <Input
                  type="number"
                  step="0.05"
                  min="0.5"
                  max="1.5"
                  value={Number.isFinite(form.fontScale) ? form.fontScale : 0}
                  onChange={(e) => {
                    const v = e.target.value;
                    setForm({
                      ...form,
                      fontScale: v === "" ? 0 : parseFloat(v),
                    });
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label>Top Margin (mm)</Label>
                <Input
                  type="number"
                  min="0"
                  value={Number.isFinite(form.marginTop) ? form.marginTop : 0}
                  onChange={(e) => {
                    const v = e.target.value;
                    setForm({ ...form, marginTop: v === "" ? 0 : parseInt(v) });
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label>Bottom Margin (mm)</Label>
                <Input
                  type="number"
                  min="0"
                  value={
                    Number.isFinite(form.marginBottom) ? form.marginBottom : 0
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    setForm({
                      ...form,
                      marginBottom: v === "" ? 0 : parseInt(v),
                    });
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label>Layout Style</Label>
                <Select
                  value={form.layoutStyle}
                  onValueChange={(v) => setForm({ ...form, layoutStyle: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select style" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="classic">Classic</SelectItem>
                    <SelectItem value="boxed">Boxed</SelectItem>
                    <SelectItem value="minimal">Minimal</SelectItem>
                    <SelectItem value="bold">Bold</SelectItem>
                    <SelectItem value="compact">Compact</SelectItem>
                    <SelectItem value="detailed">Detailed</SelectItem>
                    <SelectItem value="thermal_58">Thermal 58mm</SelectItem>
                    <SelectItem value="thermal_80">Thermal 80mm</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Separator Style</Label>
                <Select
                  value={form.separatorStyle}
                  onValueChange={(v) => setForm({ ...form, separatorStyle: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select separator" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="dashed">Dashed</SelectItem>
                    <SelectItem value="solid">Solid</SelectItem>
                    <SelectItem value="bold">Bold</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <label className="flex items-center gap-2 text-sm col-span-2">
                <Checkbox
                  checked={form.printAsPdf}
                  onCheckedChange={(v) => setForm({ ...form, printAsPdf: !!v })}
                />{" "}
                Print as PDF (opens system dialog)
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Header Text</Label>
                <Textarea
                  value={form.headerText}
                  onChange={(e) =>
                    setForm({ ...form, headerText: e.target.value })
                  }
                  rows={2}
                />
              </div>
              <div className="space-y-2">
                <Label>Footer Text</Label>
                <Textarea
                  value={form.footerText}
                  onChange={(e) =>
                    setForm({ ...form, footerText: e.target.value })
                  }
                  rows={2}
                />
              </div>
            </div>

            <div className="space-y-3">
              <Label>Item Columns</Label>
              <div className="grid grid-cols-3 gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.cols.quantity}
                    onCheckedChange={(v) =>
                      setForm({
                        ...form,
                        cols: { ...form.cols, quantity: !!v },
                      })
                    }
                  />{" "}
                  Quantity
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.cols.sku}
                    onCheckedChange={(v) =>
                      setForm({ ...form, cols: { ...form.cols, sku: !!v } })
                    }
                  />{" "}
                  SKU
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.cols.rate}
                    onCheckedChange={(v) =>
                      setForm({ ...form, cols: { ...form.cols, rate: !!v } })
                    }
                  />{" "}
                  Rate
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.cols.price}
                    onCheckedChange={(v) =>
                      setForm({ ...form, cols: { ...form.cols, price: !!v } })
                    }
                  />{" "}
                  Total
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.cols.tax}
                    onCheckedChange={(v) =>
                      setForm({ ...form, cols: { ...form.cols, tax: !!v } })
                    }
                  />{" "}
                  Tax
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.cols.discount}
                    onCheckedChange={(v) =>
                      setForm({
                        ...form,
                        cols: { ...form.cols, discount: !!v },
                      })
                    }
                  />{" "}
                  Discount
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.includeBarcode}
                    onCheckedChange={(v) =>
                      setForm({ ...form, includeBarcode: !!v })
                    }
                  />{" "}
                  Include Barcode
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.includeQr}
                    onCheckedChange={(v) =>
                      setForm({ ...form, includeQr: !!v })
                    }
                  />{" "}
                  Include QR Code
                </label>
              </div>
            </div>

            <div className="pt-2">
              <Button
                onClick={handleSave}
                disabled={saving}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {saving ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/40">
          <CardHeader>
            <div className="flex items-center space-x-2">
              <ReceiptText className="w-5 h-5 text-emerald-500" />
              <CardTitle>Custom Sections</CardTitle>
            </div>
            <CardDescription>
              Insert custom blocks anywhere in the receipt.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-end">
              <Button
                onClick={() =>
                  setForm({
                    ...form,
                    customSections: [
                      ...form.customSections,
                      {
                        id: Math.random().toString(36).slice(2),
                        title: "Custom Section",
                        content: "",
                        align: "center",
                        size: "normal",
                        bold: false,
                        italic: false,
                        position: "before_footer",
                        borderTop: false,
                        borderBottom: false,
                        paddingPx: 2,
                      },
                    ],
                  })
                }
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                Add Section
              </Button>
            </div>
            <div className="space-y-3 max-h-[600px] overflow-y-auto">
              {form.customSections.map((sec, idx) => (
                <div key={sec.id} className="rounded-md border p-3 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Title</Label>
                      <Input
                        value={sec.title}
                        onChange={(e) => {
                          const cs = [...form.customSections];
                          cs[idx] = { ...cs[idx], title: e.target.value };
                          setForm({ ...form, customSections: cs });
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Position</Label>
                      <Select
                        value={sec.position}
                        onValueChange={(v) => {
                          const cs = [...form.customSections];
                          cs[idx] = { ...cs[idx], position: v as any };
                          setForm({ ...form, customSections: cs });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select position" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="before_header">
                            Before Header
                          </SelectItem>
                          <SelectItem value="after_header">
                            After Header
                          </SelectItem>
                          <SelectItem value="before_items">
                            Before Items
                          </SelectItem>
                          <SelectItem value="after_items">
                            After Items
                          </SelectItem>
                          <SelectItem value="before_totals">
                            Before Totals
                          </SelectItem>
                          <SelectItem value="after_totals">
                            After Totals
                          </SelectItem>
                          <SelectItem value="before_footer">
                            Before Footer
                          </SelectItem>
                          <SelectItem value="after_footer">
                            After Footer
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Content</Label>
                    <Textarea
                      rows={2}
                      value={sec.content}
                      onChange={(e) => {
                        const cs = [...form.customSections];
                        cs[idx] = { ...cs[idx], content: e.target.value };
                        setForm({ ...form, customSections: cs });
                      }}
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => {
                        const cs = form.customSections.filter(
                          (c) => c.id !== sec.id,
                        );
                        setForm({ ...form, customSections: cs });
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/40 col-span-2">
          <CardHeader>
            <div className="flex items-center space-x-2">
              <ReceiptText className="w-5 h-5 text-emerald-500" />
              <CardTitle>Receipt Preview</CardTitle>
            </div>
            <CardDescription>
              Live preview based on your settings.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-3 flex items-center gap-2">
              <Button
                variant="outline"
                onClick={handlePrintTest}
                disabled={printing}
              >
                {printing ? "Printing..." : "Print Test"}
              </Button>
              {printError ? (
                <span className="text-red-500 text-xs">{printError}</span>
              ) : null}
            </div>
            <div className="mb-4 grid grid-cols-4 gap-3">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={form.showStoreInfo}
                  onCheckedChange={(v) =>
                    setForm({ ...form, showStoreInfo: !!v })
                  }
                />{" "}
                Show Store Info
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={form.showOrderNumber}
                  onCheckedChange={(v) =>
                    setForm({ ...form, showOrderNumber: !!v })
                  }
                />{" "}
                Show Order Number
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={form.showCustomerInfo}
                  onCheckedChange={(v) =>
                    setForm({ ...form, showCustomerInfo: !!v })
                  }
                />{" "}
                Show Customer
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={form.showCashier}
                  onCheckedChange={(v) =>
                    setForm({ ...form, showCashier: !!v })
                  }
                />{" "}
                Show Cashier
              </label>
            </div>

            {/* COMPACT RECEIPT PREVIEW WITH CUSTOM GRID */}
            <div className="flex justify-center">
              <div
                className="bg-white text-black font-mono border border-gray-300"
                style={{
                  width: `${form.paperWidth}mm`,
                  fontSize: `${form.fontScale}rem`,
                  paddingTop: `${form.marginTop}mm`,
                  paddingBottom: `${form.marginBottom}mm`,
                  paddingLeft: "3mm",
                  paddingRight: "3mm",
                }}
                data-preview-root="receipt"
              >
                {renderSections("before_header")}

                {/* STORE INFO */}
                {form.showStoreInfo && store && (
                  <div className="text-center text-[0.7rem] leading-tight mb-1">
                    {form.logoUrl && (
                      <div className="mb-1">
                        <img
                          src={form.logoUrl}
                          alt="Logo"
                          className="mx-auto h-14 w-auto object-contain"
                        />
                      </div>
                    )}
                    <div className="font-bold text-[0.8rem]">{store.name}</div>
                    <div>{store.address}</div>
                    <div>
                      {store.city}, {store.postal_code}
                    </div>
                    <div>
                      Ph: {store.phone} | {store.email}
                    </div>
                  </div>
                )}

                {form.headerText && (
                  <div className="text-center text-[0.65rem] my-1">
                    {form.headerText}
                  </div>
                )}

                {/* SEPARATOR */}
                <div
                  className={`my-1 ${
                    form.separatorStyle === "none"
                      ? ""
                      : form.separatorStyle === "bold"
                        ? "border-t-2 border-black"
                        : "border-t border-black"
                  } ${form.separatorStyle === "dashed" ? "border-dashed" : "border-solid"}`}
                  style={{
                    borderColor: "#000",
                    borderTopWidth:
                      form.separatorStyle === "none"
                        ? 0
                        : form.separatorStyle === "bold"
                          ? "2px"
                          : `${form.separatorThickness}px`,
                  }}
                />

                {renderSections("after_header")}

                {/* INVOICE INFO */}
                <div className="text-[0.65rem] leading-tight">
                  <div className="flex justify-between">
                    <span>
                      {form.showOrderNumber
                        ? `Invoice No: ${sample.orderNumber}`
                        : ""}
                    </span>
                    <span>Date: {displayDate}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>
                      {form.showCashier ? `Cashier: ${sample.cashier}` : ""}
                    </span>
                    <span>
                      {form.showCustomerInfo
                        ? `Customer: ${sample.customer}`
                        : ""}
                    </span>
                  </div>
                </div>

                {/* SEPARATOR */}
                <div
                  className={`my-1 ${
                    form.separatorStyle === "none"
                      ? ""
                      : form.separatorStyle === "bold"
                        ? "border-t-2 border-black"
                        : "border-t border-black"
                  } ${form.separatorStyle === "dashed" ? "border-dashed" : "border-solid"}`}
                  style={{
                    borderColor: "#000",
                  }}
                />

                {renderSections("before_items")}

                {/* ITEMS HEADER - CUSTOM GRID */}
                <div className="text-[0.65rem] font-bold border-b border-black pb-0.5 mb-1">
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: gridTemplate,
                      gap: "4px",
                    }}
                  >
                    <div>ITEM</div>
                    <div className="text-center">QTY</div>
                    <div className="text-right">RATE</div>
                    <div className="text-right">TOTAL</div>
                  </div>
                </div>

                {/* ITEMS - CUSTOM GRID */}
                <div className="text-[0.6rem] space-y-0.5">
                  {sample.items.map((it, idx) => (
                    <div key={idx} className="py-0.5 border-b border-gray-200">
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: gridTemplate,
                          gap: "4px",
                        }}
                      >
                        <div>
                          <div className="font-semibold">{it.name}</div>
                          {form.cols.sku && (
                            <div className="text-gray-600 text-[0.55rem]">
                              SKU: {it.sku}
                            </div>
                          )}
                        </div>
                        {form.cols.quantity && (
                          <div className="text-center">
                            {it.qty}
                            {it.unit}
                          </div>
                        )}
                        {form.cols.rate && (
                          <div className="text-right">
                            {currencySign}
                            {it.price.toFixed(2)}
                          </div>
                        )}
                        {form.cols.price && (
                          <div className="text-right font-semibold">
                            {currencySign}
                            {(it.price * it.qty).toFixed(2)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* SEPARATOR */}
                <div
                  className={`my-1 ${
                    form.separatorStyle === "none"
                      ? ""
                      : form.separatorStyle === "bold"
                        ? "border-t-2 border-black"
                        : "border-t border-black"
                  } ${form.separatorStyle === "dashed" ? "border-dashed" : "border-solid"}`}
                  style={{
                    borderColor: "#000",
                  }}
                />

                {renderSections("after_items")}
                {renderSections("before_totals")}

                {/* TOTALS */}
                <div className="text-[0.7rem] space-y-0.5">
                  <div className="flex justify-between">
                    <span>SubTotal:</span>
                    <span>
                      {currencySign}
                      {totals.subtotal.toFixed(2)}
                    </span>
                  </div>
                  {form.cols.tax && totals.tax > 0 && (
                    <div className="flex justify-between">
                      <span>Tax:</span>
                      <span>
                        {currencySign}
                        {totals.tax.toFixed(2)}
                      </span>
                    </div>
                  )}
                  {form.cols.discount && totals.discount > 0 && (
                    <div className="flex justify-between">
                      <span>Discount:</span>
                      <span>
                        -{currencySign}
                        {totals.discount.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>

                {renderSections("after_totals")}

                {/* SEPARATOR */}
                <div
                  className={`my-1 ${
                    form.separatorStyle === "none"
                      ? ""
                      : form.separatorStyle === "bold"
                        ? "border-t-2 border-black"
                        : "border-t border-black"
                  } ${form.separatorStyle === "dashed" ? "border-dashed" : "border-solid"}`}
                  style={{
                    borderColor: "#000",
                  }}
                />

                {/* TOTAL */}
                <div className="text-[0.75rem] font-bold flex justify-between">
                  <span>Total:</span>
                  <span>
                    {currencySign}
                    {totals.total.toFixed(2)}
                  </span>
                </div>

                {/* SEPARATOR */}
                <div
                  className={`my-1 ${
                    form.separatorStyle === "none"
                      ? ""
                      : form.separatorStyle === "bold"
                        ? "border-t-2 border-black"
                        : "border-t border-black"
                  } ${form.separatorStyle === "dashed" ? "border-dashed" : "border-solid"}`}
                  style={{
                    borderColor: "#000",
                  }}
                />

                {renderSections("before_footer")}

                {/* FOOTER */}
                {form.footerText && (
                  <div className="text-center text-[0.7rem] font-bold my-2">
                    {form.footerText.toUpperCase()}
                  </div>
                )}

                {/* BARCODE/QR */}
                {(form.includeBarcode || form.includeQr) && (
                  <div className="text-center mt-2">
                    {form.includeBarcode && (
                      <div className="text-[0.6rem] tracking-widest mb-1">
                        |||||| {sample.orderNumber} ||||||
                      </div>
                    )}
                    {form.includeQr && (
                      <div className="text-[0.6rem] text-gray-600">
                        [QR CODE]
                      </div>
                    )}
                  </div>
                )}

                {renderSections("after_footer")}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

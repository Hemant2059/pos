"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { toast } from "sonner";
import { select, execute } from "@/lib/database";
import {
  Printer,
  Cpu,
  ScanBarcode,
  HardDrive,
  Usb,
  Radio,
  BadgeCheck,
  TriangleAlert,
} from "lucide-react";

interface HardwareSettings {
  hardware_id: number;
  store_id: number;
  printer_type: string | null;
  printer_interface: string | null;
  printer_address: string | null;
  printer_vendor_id: string | null;
  printer_product_id: string | null;
  scanner_mode: string | null;
  scanner_vendor_id: string | null;
  scanner_product_id: string | null;
  cash_drawer_enabled: number;
  cash_drawer_pulse_ms: number;
  scale_port: string | null;
  scale_baud_rate: number | null;
  card_reader_device: string | null;
  driver_notes: string | null;
}

export default function HardwareSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<HardwareSettings | null>(null);

  const [form, setForm] = useState({
    printerType: "thermal_80",
    printerInterface: "system",
    printerAddress: "",
    printerVendorId: "",
    printerProductId: "",
    scannerMode: "keyboard_wedge",
    scannerVendorId: "",
    scannerProductId: "",
    cashDrawerEnabled: false,
    cashDrawerPulseMs: 100,
    scalePort: "",
    scaleBaudRate: 9600,
    cardReaderDevice: "",
    driverNotes: "",
  });

  useEffect(() => {
    async function load() {
      try {
        // Ensure table exists and fetch or create settings row
        await execute(`
          CREATE TABLE IF NOT EXISTS pos_hardware_settings (
            hardware_id INTEGER PRIMARY KEY AUTOINCREMENT,
            store_id INTEGER NOT NULL,
            printer_type VARCHAR(20) DEFAULT 'thermal_80',
            printer_interface VARCHAR(20) DEFAULT 'system',
            printer_address TEXT,
            printer_vendor_id VARCHAR(10),
            printer_product_id VARCHAR(10),
            scanner_mode VARCHAR(20) DEFAULT 'keyboard_wedge',
            scanner_vendor_id VARCHAR(10),
            scanner_product_id VARCHAR(10),
            cash_drawer_enabled BOOLEAN DEFAULT 0,
            cash_drawer_pulse_ms INTEGER DEFAULT 100,
            scale_port TEXT,
            scale_baud_rate INTEGER DEFAULT 9600,
            card_reader_device TEXT,
            driver_notes TEXT,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `);
        await execute(`
           INSERT OR IGNORE INTO pos_hardware_settings (hardware_id, store_id) VALUES (1, 1)
         `);
        const [s] = await select<HardwareSettings>(`
           SELECT * FROM pos_hardware_settings WHERE store_id = 1 LIMIT 1
         `);
        if (!s) {
          await execute(
            `INSERT INTO pos_hardware_settings (store_id) VALUES (1)`,
          );
        }
        const [fetched] = await select<HardwareSettings>(`
           SELECT * FROM pos_hardware_settings WHERE store_id = 1 LIMIT 1
         `);
        setSettings(fetched);
        setForm({
          printerType: fetched.printer_type || "thermal_80",
          printerInterface: fetched.printer_interface || "system",
          printerAddress: fetched.printer_address || "",
          printerVendorId: fetched.printer_vendor_id || "",
          printerProductId: fetched.printer_product_id || "",
          scannerMode: fetched.scanner_mode || "keyboard_wedge",
          scannerVendorId: fetched.scanner_vendor_id || "",
          scannerProductId: fetched.scanner_product_id || "",
          cashDrawerEnabled: !!fetched.cash_drawer_enabled,
          cashDrawerPulseMs: fetched.cash_drawer_pulse_ms ?? 100,
          scalePort: fetched.scale_port || "",
          scaleBaudRate: fetched.scale_baud_rate ?? 9600,
          cardReaderDevice: fetched.card_reader_device || "",
          driverNotes: fetched.driver_notes || "",
        });
      } catch (e) {
        console.error("Failed to load hardware settings", e);
        toast.error("Failed to load hardware settings");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      await execute(
        `UPDATE pos_hardware_settings SET 
            printer_type = ?, printer_interface = ?, printer_address = ?, 
            printer_vendor_id = ?, printer_product_id = ?, 
            scanner_mode = ?, scanner_vendor_id = ?, scanner_product_id = ?, 
            cash_drawer_enabled = ?, cash_drawer_pulse_ms = ?, 
            scale_port = ?, scale_baud_rate = ?, 
            card_reader_device = ?, driver_notes = ?, 
            updated_at = CURRENT_TIMESTAMP
          WHERE hardware_id = ?`,
        [
          form.printerType,
          form.printerInterface,
          form.printerAddress || null,
          form.printerVendorId || null,
          form.printerProductId || null,
          form.scannerMode,
          form.scannerVendorId || null,
          form.scannerProductId || null,
          form.cashDrawerEnabled ? 1 : 0,
          form.cashDrawerPulseMs,
          form.scalePort || null,
          form.scaleBaudRate,
          form.cardReaderDevice || null,
          form.driverNotes || null,
          settings.hardware_id,
        ],
      );
      toast.success("Hardware settings saved");
    } catch (e) {
      console.error("Save failed", e);
      toast.error("Failed to save hardware settings");
    } finally {
      setSaving(false);
    }
  };

  const [scanTesting, setScanTesting] = useState(false);
  const [scanResult, setScanResult] = useState("");
  useEffect(() => {
    if (!scanTesting) return;
    const handler = (e: KeyboardEvent) => {
      // Simple keyboard wedge capture (barcode scanners emit fast key sequences)
      if (e.key.length === 1 || e.key === "Enter") {
        setScanResult((prev) => {
          const next = e.key === "Enter" ? prev + "\n" : prev + e.key;
          return next;
        });
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [scanTesting]);

  const [serialPorts, setSerialPorts] = useState<string[]>([]);
  const detectSerialPorts = async () => {
    try {
      // Browser Serial API (works in Tauri with Chromium engine)
      const navAny = navigator as any;
      if (!navAny.serial) {
        toast.error("Serial API not available");
        return;
      }
      const ports = await navAny.serial.getPorts();
      setSerialPorts(ports.map((p: any, i: number) => `Port ${i + 1}`));
      toast.success(`Detected ${ports.length} ports`);
    } catch {
      toast.error("Failed to detect serial ports");
    }
  };

  const handlePrintTest = async () => {
    try {
      const paper =
        form.printerType === "thermal_58"
          ? "58mm"
          : form.printerType === "thermal_80"
            ? "80mm"
            : "A4";
      const preview = document.querySelector(
        "[data-preview-root='receipt']",
      ) as HTMLElement | null;
      const content =
        preview?.innerHTML ||
        `
        <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; padding: 6mm;">
          <div style="text-align:center; font-weight:700; font-size:12px; margin-bottom:6px;">PRINTER TEST</div>
          <div style="font-size:10px; margin-bottom:4px;">Store: Demo Store</div>
          <div style="border-top:1px dashed #000; margin:4px 0;"></div>
          <div style="display:flex; justify-content:space-between; font-size:10px;">
            <span>Item</span><span>Qty</span><span>Rate</span><span>Total</span>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:10px;">
            <span>Test Article</span><span>1</span><span>100.00</span><span>100.00</span>
          </div>
          <div style="border-top:1px dashed #000; margin:4px 0;"></div>
          <div style="display:flex; justify-content:space-between; font-weight:700; font-size:11px;">
            <span>Total</span><span>100.00</span>
          </div>
          <div style="border-top:1px dashed #000; margin:6px 0;"></div>
          <div style="text-align:center; font-size:9px;">THANK YOU</div>
        </div>
        `;
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = paper === "A4" ? "210mm" : paper;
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
      const extraStyles = `
        <style>
          html, body { margin: 0; padding: 0; }
          @page { size: ${paper}; margin: 0; }
        </style>
      `;
      doc.open();
      doc.write(
        `<html><head>${headAssets}${extraStyles}</head><body>${content}</body></html>`,
      );
      doc.close();
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } finally {
          setTimeout(() => {
            document.body.removeChild(iframe);
          }, 500);
        }
      };
    } catch {
      toast.error("Print failed");
    }
  };

  const [driverStatus, setDriverStatus] = useState<{
    printer: string;
    scanner: string;
  }>({
    printer: "Unknown",
    scanner: "Unknown",
  });
  useEffect(() => {
    const navAny = navigator as any;
    const usbOk = !!navAny.usb;
    const hidOk = !!navAny.hid;
    setDriverStatus({
      printer:
        form.printerInterface === "system" ||
        form.printerInterface === "network"
          ? "OK"
          : usbOk
            ? "OK"
            : "Needed",
      scanner:
        form.scannerMode === "keyboard_wedge" ? "OK" : hidOk ? "OK" : "Needed",
    });
  }, [form.printerInterface, form.scannerMode]);

  const installDrivers = (section: "printers" | "hid") => {
    try {
      const isMac = navigator.userAgent.includes("Mac");
      const isWin = navigator.userAgent.includes("Windows");
      if (isMac) {
        // Open System Settings (Printers & Scanners) if possible
        window.open("x-apple.systempreferences:", "_self");
        toast.info("Opening System Settings. Navigate to Printers & Scanners.");
      } else if (isWin) {
        // Windows settings deep link
        if (section === "printers") {
          window.open("ms-settings:printers", "_self");
        } else {
          window.open("ms-settings:devices", "_self");
        }
        toast.info("Opening Windows Settings for device management.");
      } else {
        toast.info(
          "Please install drivers using your OS’s settings or vendor site.",
        );
      }
    } catch {
      toast.error("Unable to open system settings. Install manually.");
    }
  };

  const [permStatus, setPermStatus] = useState<{
    camera: string;
    usb: string;
    hid: string;
    serial: string;
  }>({
    camera: "Unknown",
    usb: "Unknown",
    hid: "Unknown",
    serial: "Unknown",
  });
  const parseHex = (v?: string) => {
    if (!v) return undefined;
    try {
      const s = v.trim().toLowerCase();
      const n = s.startsWith("0x") ? parseInt(s.slice(2), 16) : parseInt(s, 16);
      return Number.isFinite(n) ? n : undefined;
    } catch {
      return undefined;
    }
  };
  const requestCamera = async () => {
    try {
      const navAny = navigator as any;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setPermStatus((p) => ({ ...p, camera: "Unavailable" }));
        toast.error(
          "Camera API not available. Use Chrome on HTTPS/localhost or enable camera in native app.",
        );
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
      setPermStatus((p) => ({ ...p, camera: "Granted" }));
      toast.success("Camera permission granted");
    } catch (e: any) {
      setPermStatus((p) => ({ ...p, camera: "Denied" }));
      toast.error(`Camera permission denied: ${e?.message || "error"}`);
    }
  };
  const requestUSB = async () => {
    try {
      const navAny = navigator as any;
      if (!navAny.usb) {
        toast.error("WebUSB not available");
        setPermStatus((p) => ({ ...p, usb: "Unavailable" }));
        return;
      }
      const filters: any[] = [];
      const pv = parseHex(form.printerVendorId);
      const pp = parseHex(form.printerProductId);
      const sv = parseHex(form.scannerVendorId);
      const sp = parseHex(form.scannerProductId);
      if (pv)
        filters.push(pp ? { vendorId: pv, productId: pp } : { vendorId: pv });
      if (sv)
        filters.push(sp ? { vendorId: sv, productId: sp } : { vendorId: sv });
      if (filters.length === 0) {
        toast.info("Set VID/PID to request a specific USB device");
        return;
      }
      const device = await navAny.usb.requestDevice({ filters });
      if (device) {
        setPermStatus((p) => ({ ...p, usb: "Granted" }));
        toast.success("USB device access granted");
      }
    } catch (e: any) {
      setPermStatus((p) => ({ ...p, usb: "Denied" }));
      toast.error(`USB access denied: ${e?.message || "error"}`);
    }
  };
  const requestHID = async () => {
    try {
      const navAny = navigator as any;
      if (!navAny.hid) {
        toast.error("WebHID not available");
        setPermStatus((p) => ({ ...p, hid: "Unavailable" }));
        return;
      }
      const filters: any[] = [];
      const sv = parseHex(form.scannerVendorId);
      const sp = parseHex(form.scannerProductId);
      if (sv)
        filters.push(sp ? { vendorId: sv, productId: sp } : { vendorId: sv });
      if (filters.length === 0) {
        toast.info("Set scanner VID/PID to request HID device");
        return;
      }
      const devices = await navAny.hid.requestDevice({ filters });
      if (devices && devices.length > 0) {
        setPermStatus((p) => ({ ...p, hid: "Granted" }));
        toast.success("HID device access granted");
      }
    } catch (e: any) {
      setPermStatus((p) => ({ ...p, hid: "Denied" }));
      toast.error(`HID access denied: ${e?.message || "error"}`);
    }
  };
  const requestSerial = async () => {
    try {
      const navAny = navigator as any;
      if (!navAny.serial) {
        toast.error("Web Serial not available");
        setPermStatus((p) => ({ ...p, serial: "Unavailable" }));
        return;
      }
      const port = await navAny.serial.requestPort();
      if (port) {
        setPermStatus((p) => ({ ...p, serial: "Granted" }));
        toast.success("Serial port access granted");
      }
    } catch (e: any) {
      setPermStatus((p) => ({ ...p, serial: "Denied" }));
      toast.error(`Serial access denied: ${e?.message || "error"}`);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Cpu className="w-6 h-6 text-emerald-500 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Hardware Settings</h1>
        <p className="text-muted-foreground">
          Configure POS hardware devices and run basic tests.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Card className="bg-card/50 border-border/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Printer className="w-5 h-5 text-emerald-500" />
              Printer
            </CardTitle>
            <CardDescription>
              Select printer type/interface and test.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select
                  value={form.printerType}
                  onValueChange={(v) => setForm({ ...form, printerType: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Printer type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="thermal_58">Thermal 58mm</SelectItem>
                    <SelectItem value="thermal_80">Thermal 80mm</SelectItem>
                    <SelectItem value="laser_a4">A4 (Laser)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Interface</Label>
                <Select
                  value={form.printerInterface}
                  onValueChange={(v) =>
                    setForm({ ...form, printerInterface: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Interface" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="system">System Default</SelectItem>
                    <SelectItem value="usb">USB (VID/PID)</SelectItem>
                    <SelectItem value="network">Network (IP:Port)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.printerInterface === "network" && (
                <div className="space-y-2 col-span-2">
                  <Label>IP:Port</Label>
                  <Input
                    placeholder="e.g., 192.168.1.50:9100"
                    value={form.printerAddress}
                    onChange={(e) =>
                      setForm({ ...form, printerAddress: e.target.value })
                    }
                  />
                </div>
              )}
              {form.printerInterface === "usb" && (
                <>
                  <div className="space-y-2">
                    <Label>Vendor ID</Label>
                    <Input
                      placeholder="e.g., 0x1234"
                      value={form.printerVendorId}
                      onChange={(e) =>
                        setForm({ ...form, printerVendorId: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Product ID</Label>
                    <Input
                      placeholder="e.g., 0x5678"
                      value={form.printerProductId}
                      onChange={(e) =>
                        setForm({ ...form, printerProductId: e.target.value })
                      }
                    />
                  </div>
                </>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handlePrintTest}>
                Test Printer
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ScanBarcode className="w-5 h-5 text-emerald-500" />
              Barcode Scanner
            </CardTitle>
            <CardDescription>
              Keyboard wedge or HID modes; basic input test.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Mode</Label>
                <Select
                  value={form.scannerMode}
                  onValueChange={(v) => setForm({ ...form, scannerMode: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Scanner mode" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="keyboard_wedge">
                      Keyboard Wedge
                    </SelectItem>
                    <SelectItem value="hid">USB HID (VID/PID)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.scannerMode === "hid" && (
                <>
                  <div className="space-y-2">
                    <Label>Vendor ID</Label>
                    <Input
                      placeholder="e.g., 0x1234"
                      value={form.scannerVendorId}
                      onChange={(e) =>
                        setForm({ ...form, scannerVendorId: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Product ID</Label>
                    <Input
                      placeholder="e.g., 0x5678"
                      value={form.scannerProductId}
                      onChange={(e) =>
                        setForm({ ...form, scannerProductId: e.target.value })
                      }
                    />
                  </div>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setScanTesting(!scanTesting);
                  setScanResult("");
                }}
              >
                {scanTesting ? "Stop Test" : "Start Test"}
              </Button>
              <span className="text-xs text-muted-foreground">
                Aim the scanner at a code and scan while test is active.
              </span>
            </div>
            <TextareaLike value={scanResult} />
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-emerald-500" />
              Scale / Serial
            </CardTitle>
            <CardDescription>
              Detect serial ports and set scale parameters.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Baud Rate</Label>
                <Input
                  type="number"
                  value={form.scaleBaudRate}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      scaleBaudRate: parseInt(e.target.value || "0") || 9600,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Selected Port</Label>
                <Input
                  placeholder="Manual port name"
                  value={form.scalePort}
                  onChange={(e) =>
                    setForm({ ...form, scalePort: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={detectSerialPorts}>
                Detect Ports
              </Button>
              {serialPorts.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  {serialPorts.join(", ")}
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleSave}
                disabled={saving}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Usb className="w-5 h-5 text-emerald-500" />
              Cash Drawer
            </CardTitle>
            <CardDescription>
              Enable drawer kick via printer pulse.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={form.cashDrawerEnabled}
                  onCheckedChange={(v) =>
                    setForm({ ...form, cashDrawerEnabled: !!v })
                  }
                />{" "}
                Enable Drawer Kick
              </label>
              <div className="space-y-2">
                <Label>Pulse (ms)</Label>
                <Input
                  type="number"
                  value={form.cashDrawerPulseMs}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      cashDrawerPulseMs: parseInt(e.target.value || "0") || 100,
                    })
                  }
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  toast.info("Will be enabled with native printer integration")
                }
              >
                Test Drawer
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/40 col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BadgeCheck className="w-5 h-5 text-emerald-500" />
              Browser Permissions
            </CardTitle>
            <CardDescription>
              Request access needed for printing and scanning.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label>Camera</Label>
                <div className="text-xs text-muted-foreground">
                  Status: {permStatus.camera}
                </div>
                <Button variant="outline" onClick={requestCamera}>
                  Request Camera
                </Button>
              </div>
              <div className="space-y-2">
                <Label>USB</Label>
                <div className="text-xs text-muted-foreground">
                  Status: {permStatus.usb}
                </div>
                <Button variant="outline" onClick={requestUSB}>
                  Request USB
                </Button>
              </div>
              <div className="space-y-2">
                <Label>HID</Label>
                <div className="text-xs text-muted-foreground">
                  Status: {permStatus.hid}
                </div>
                <Button variant="outline" onClick={requestHID}>
                  Request HID
                </Button>
              </div>
              <div className="space-y-2">
                <Label>Serial</Label>
                <div className="text-xs text-muted-foreground">
                  Status: {permStatus.serial}
                </div>
                <Button variant="outline" onClick={requestSerial}>
                  Request Serial
                </Button>
              </div>
            </div>
            <div className="text-xs text-muted-foreground">
              Some permissions require a user gesture and showing a native
              chooser. Provide VID/PID for USB/HID before requesting.
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/40 col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Radio className="w-5 h-5 text-emerald-500" />
              Drivers & Diagnostics
            </CardTitle>
            <CardDescription>
              Install device drivers and run basic app-level diagnostics.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Card Reader Device</Label>
                <Input
                  placeholder="Model / Port / Address"
                  value={form.cardReaderDevice}
                  onChange={(e) =>
                    setForm({ ...form, cardReaderDevice: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2 col-span-2">
                <Label>Driver Notes</Label>
                <Input
                  placeholder="Driver version, vendor site, steps..."
                  value={form.driverNotes}
                  onChange={(e) =>
                    setForm({ ...form, driverNotes: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => installDrivers("printers")}
              >
                Install Drivers
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  toast.success(
                    "App can see basic capabilities. Native tests later.",
                  )
                }
              >
                Run Diagnostics
              </Button>
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <TriangleAlert className="w-3 h-3" /> Some hardware tests
                require native integration.
              </span>
            </div>
            <div className="pt-2">
              <Button
                onClick={handleSave}
                disabled={saving}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {saving ? "Saving..." : "Save All"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function TextareaLike({ value }: { value: string }) {
  return (
    <div className="border rounded-md p-3 min-h-[100px] text-xs whitespace-pre-wrap bg-muted/30">
      {value || "Waiting for input..."}
    </div>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import { Store, Building2, Save, Globe, Phone, Mail, MapPin, Loader2, Image as ImageIcon, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [store, setStore] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    postal_code: "",
    logo_url: "",
  });
  const [org, setOrg] = useState({
    name: "",
    tax_id: "",
  });
  const [isDragging, setIsDragging] = useState(false);
  const imgInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const [storeData] = await select<any>("SELECT * FROM stores LIMIT 1");
        const [orgData] = await select<any>("SELECT * FROM organizations LIMIT 1");
        
        if (storeData) {
          setStore({
            name: storeData.name,
            email: storeData.email || "",
            phone: storeData.phone || "",
            address: storeData.address_line1 || "",
            city: storeData.city || "",
            postal_code: storeData.postal_code || "",
            logo_url: storeData.logo_url || "",
          });
        }
        if (orgData) {
          setOrg({
            name: orgData.name,
            tax_id: orgData.tax_id || "",
          });
        }
      } catch (error) {
        console.error("Settings load failed:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await execute(
        "UPDATE stores SET name = ?, email = ?, phone = ?, address_line1 = ?, city = ?, postal_code = ?, logo_url = ?, updated_at = CURRENT_TIMESTAMP WHERE store_id = 1",
        [store.name, store.email, store.phone, store.address, store.city, store.postal_code, store.logo_url || null]
      );
      await execute(
        "UPDATE organizations SET name = ?, tax_id = ?, updated_at = CURRENT_TIMESTAMP WHERE organization_id = 1",
        [org.name, org.tax_id]
      );
      toast.success("Settings saved successfully");
    } catch (error) {
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Configure your store identity and preferences.</p>
      </div>

      <div className="grid gap-6">
        <Card className="bg-card/50 border-border/40">
          <CardHeader>
            <div className="flex items-center space-x-2">
              <Store className="w-5 h-5 text-emerald-500" />
              <CardTitle>Store Information</CardTitle>
            </div>
            <CardDescription>Public details shown on receipts and invoices.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Store Name</label>
                <Input 
                  value={store.name} 
                  onChange={e => setStore({...store, name: e.target.value})} 
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Store Email</label>
                <Input 
                  value={store.email} 
                  onChange={e => setStore({...store, email: e.target.value})} 
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Phone Number</label>
              <Input 
                value={store.phone} 
                onChange={e => setStore({...store, phone: e.target.value})} 
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Street Address</label>
              <Input 
                value={store.address} 
                onChange={e => setStore({...store, address: e.target.value})} 
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">City</label>
                <Input 
                  value={store.city} 
                  onChange={e => setStore({...store, city: e.target.value})} 
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Postal Code</label>
                <Input 
                  value={store.postal_code} 
                  onChange={e => setStore({...store, postal_code: e.target.value})} 
                />
              </div>
            </div>
            <div className="space-y-2 pt-4 border-t">
              <label className="text-sm font-medium">Store Logo</label>
              <p className="text-xs text-muted-foreground mb-2">Upload or paste a logo URL (shown on receipts)</p>
              <div className="flex items-center gap-4">
                <div 
                  className={`w-20 h-20 rounded-lg border-2 border-dashed flex items-center justify-center overflow-hidden shrink-0 cursor-pointer ${
                    isDragging ? "border-emerald-500 bg-emerald-500/5" : "border-border/40 bg-muted/30"
                  }`}
                  onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); }}
                  onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                  onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (!file || !file.type.startsWith("image/")) return;
                    const reader = new FileReader();
                    reader.onload = () => setStore({...store, logo_url: String(reader.result)});
                    reader.readAsDataURL(file);
                  }}
                  onClick={() => imgInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      imgInputRef.current?.click();
                    }
                  }}
                  aria-label="Upload store logo"
                >
                  {store.logo_url ? (
                    <img src={store.logo_url} alt="Store Logo" className="w-full h-full object-contain" />
                  ) : (
                    <UploadCloud className="w-6 h-6 text-muted-foreground/40" />
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <Input 
                    value={store.logo_url} 
                    onChange={e => setStore({...store, logo_url: e.target.value})} 
                    placeholder="https://example.com/logo.png or data:image..."
                  />
                  <input
                    ref={imgInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => setStore({...store, logo_url: String(reader.result)});
                      reader.readAsDataURL(file);
                      if (imgInputRef.current) imgInputRef.current.value = "";
                    }}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/40">
          <CardHeader>
            <div className="flex items-center space-x-2">
              <Building2 className="w-5 h-5 text-cyan-500" />
              <CardTitle>Organization Details</CardTitle>
            </div>
            <CardDescription>Legal and tax information for the business.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Legal Business Name</label>
              <Input 
                value={org.name} 
                onChange={e => setOrg({...org, name: e.target.value})} 
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Tax ID / VAT Number</label>
              <Input 
                value={org.tax_id} 
                onChange={e => setOrg({...org, tax_id: e.target.value})} 
              />
            </div>
          </CardContent>
          <CardFooter className="bg-muted/20 flex justify-end">
            <Button 
              onClick={handleSave} 
              disabled={saving}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save Changes
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}

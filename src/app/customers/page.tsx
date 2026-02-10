"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Search, Pencil, Trash2, User, Mail, Phone, MapPin, Loader2, Calendar, Tag, ShieldCheck, Download, FileSpreadsheet, FileText } from "lucide-react";
import { exportToCSV, exportToExcel, exportToPDF } from "@/lib/export";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

interface Customer {
  customer_id: number;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  customer_type: string;
  customer_segment: string | null;
  date_of_birth: string | null;
  gender: string | null;
  marketing_opt_in: number;
  notes: string | null;
  // Address fields (flattened from default address)
  address_id: number | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state_province: string | null;
  postal_code: string | null;
  country: string | null;
  // Loyalty
  total_lifetime_value: number;
  loyalty_points: number;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      // Join customers with their default address and loyalty calculations
      const data = await select<Customer>(`
        SELECT 
          c.*,
          ca.address_id, ca.address_line1, ca.address_line2, ca.city, ca.state_province, ca.postal_code, ca.country,
          COALESCE(cl.points_balance, 0) as loyalty_points
        FROM customers c
        LEFT JOIN customer_addresses ca ON c.customer_id = ca.customer_id AND ca.is_default = 1
        LEFT JOIN customer_loyalty cl ON c.customer_id = cl.customer_id
        ORDER BY c.updated_at DESC
      `);
      setCustomers(data);
    } catch (error) {
      console.error("Failed to fetch customers:", error);
      toast.error("Failed to load customers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to deactivate this customer?")) return;
    try {
      await execute("UPDATE customers SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE customer_id = ?", [id]);
      toast.success("Customer set inactive");
      fetchCustomers();
    } catch (error) {
      toast.error("Failed to delete customer");
    }
  };

  const filteredCustomers = customers.filter(
    (c) =>
      `${c.first_name} ${c.last_name}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.phone && c.phone.includes(searchQuery)) ||
      (c.email && c.email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleExport = (type: 'csv' | 'excel' | 'pdf') => {
    const headers = ["Name", "Email", "Phone", "Type", "Segment", "City", "State", "Loyalty Points"];
    const data = filteredCustomers.map(c => [
      `${c.first_name} ${c.last_name}`,
      c.email || "-",
      c.phone || "-",
      c.customer_type,
      c.customer_segment || "-",
      c.city || "-",
      c.state_province || "-",
      c.loyalty_points.toString()
    ]);

    const config = {
      filename: `customers_export_${new Date().toISOString().split('T')[0]}`,
      title: "Customer Directory",
      headers,
      data
    };

    if (type === 'csv') exportToCSV(config);
    else if (type === 'excel') exportToExcel(config);
    else exportToPDF(config);
    
    toast.success(`${type.toUpperCase()} exported successfully`);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Customer Management</h1>
          <p className="text-muted-foreground">Manage relationships, profiles, and loyalty.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => handleExport('csv')} className="h-9 px-3">
            <Download className="w-4 h-4 mr-2 text-emerald-500" />
            CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('excel')} className="h-9 px-3">
            <FileSpreadsheet className="w-4 h-4 mr-2 text-emerald-500" />
            Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('pdf')} className="h-9 px-3">
            <FileText className="w-4 h-4 mr-2 text-emerald-500" />
            PDF
          </Button>
          <div className="border-l border-border/40 pl-2">
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button className="bg-emerald-600 hover:bg-emerald-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Customer
                </Button>
              </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add New Customer</DialogTitle>
            </DialogHeader>
            <CustomerForm 
              onSuccess={() => {
                setIsAddDialogOpen(false);
                fetchCustomers();
              }} 
            />
          </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by Name, Email or Phone..."
            className="pl-9 bg-muted/50"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="border border-border/40 rounded-lg overflow-hidden bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead>Customer</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Segment</TableHead>
              <TableHead>Location</TableHead>
              <TableHead className="text-center">Points</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                    Loading profiles...
                </TableCell>
              </TableRow>
            ) : filteredCustomers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground italic">
                  No customers found. 
                </TableCell>
              </TableRow>
            ) : (
              filteredCustomers.map((customer) => (
                <TableRow key={customer.customer_id} className="group hover:bg-muted/30">
                  <TableCell>
                    <div className="font-bold">{customer.first_name} {customer.last_name}</div>
                    <div className="text-[10px] text-muted-foreground flex items-center">
                       {customer.customer_type === 'vip' ? <Badge variant="default" className="h-4 px-1 mr-1 text-[9px] bg-purple-500">VIP</Badge> : null}
                       ID: {customer.customer_id}
                    </div>
                  </TableCell>
                  <TableCell>
                     <div className="space-y-0.5">
                       {customer.email && (
                         <div className="flex items-center text-xs text-muted-foreground">
                            <Mail className="w-3 h-3 mr-1.5 opacity-70" /> {customer.email}
                         </div>
                       )}
                       {customer.phone && (
                         <div className="flex items-center text-xs text-muted-foreground">
                            <Phone className="w-3 h-3 mr-1.5 opacity-70" /> {customer.phone}
                         </div>
                       )}
                     </div>
                  </TableCell>
                  <TableCell>
                     {customer.customer_segment ? (
                       <Badge variant="outline" className="capitalize text-[10px]">{customer.customer_segment}</Badge>
                     ) : <span className="text-muted-foreground text-xs">-</span>}
                  </TableCell>
                  <TableCell>
                     {customer.city ? (
                        <div className="text-xs flex items-center text-muted-foreground">
                           <MapPin className="w-3 h-3 mr-1 opacity-70" /> {customer.city}, {customer.state_province}
                        </div>
                     ) : <span className="text-muted-foreground text-xs">-</span>}
                  </TableCell>
                  <TableCell className="text-center">
                     <div className="inline-flex items-center justify-center min-w-12 px-2 py-1 rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-bold border border-emerald-200/50">
                        {customer.loyalty_points.toLocaleString()}
                     </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end space-x-1">
                       <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-emerald-500">
                            <Pencil className="w-4 h-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl">
                          <DialogHeader>
                            <DialogTitle>Edit Customer</DialogTitle>
                          </DialogHeader>
                          <CustomerForm 
                            customer={customer} 
                            onSuccess={() => fetchCustomers()} 
                          />
                        </DialogContent>
                      </Dialog>
                      <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive text-muted-foreground" onClick={() => handleDelete(customer.customer_id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function CustomerForm({ customer, onSuccess }: { customer?: Customer, onSuccess: () => void }) {
  const [formData, setFormData] = useState({
    firstName: customer?.first_name || "",
    lastName: customer?.last_name || "",
    email: customer?.email || "",
    phone: customer?.phone || "",
    dob: customer?.date_of_birth || "",
    gender: customer?.gender || "not_specified",
    type: customer?.customer_type || "retail",
    segment: customer?.customer_segment || "",
    marketing: customer?.marketing_opt_in === 1,
    notes: customer?.notes || "",
    // Address
    address1: customer?.address_line1 || "",
    address2: customer?.address_line2 || "",
    city: customer?.city || "",
    state: customer?.state_province || "",
    zip: customer?.postal_code || "",
    country: customer?.country || "USA",
  });
  
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (customer) {
        // Update Customer
        await execute(
          `UPDATE customers SET 
             first_name = ?, last_name = ?, email = ?, phone = ?, 
             date_of_birth = ?, gender = ?, customer_type = ?, customer_segment = ?, 
             marketing_opt_in = ?, notes = ?, updated_at = CURRENT_TIMESTAMP 
           WHERE customer_id = ?`,
          [
            formData.firstName, formData.lastName, formData.email, formData.phone,
            formData.dob || null, formData.gender, formData.type, formData.segment || null,
            formData.marketing ? 1 : 0, formData.notes,
            customer.customer_id
          ]
        );

        // Update Address (Upsert logic - simplified to check ID or Insert)
        if (customer.address_id) {
           await execute(
             `UPDATE customer_addresses SET 
                address_line1 = ?, address_line2 = ?, city = ?, state_province = ?, 
                postal_code = ?, country = ?, updated_at = CURRENT_TIMESTAMP
              WHERE address_id = ?`,
             [formData.address1, formData.address2, formData.city, formData.state, formData.zip, formData.country, customer.address_id]
           );
        } else if (formData.address1) {
           // Insert new address if one didn't exist but now does
           await execute(
             `INSERT INTO customer_addresses (customer_id, address_type, is_default, address_line1, address_line2, city, state_province, postal_code, country)
              VALUES (?, 'billing', 1, ?, ?, ?, ?, ?, ?)`,
             [customer.customer_id, formData.address1, formData.address2, formData.city, formData.state, formData.zip, formData.country]
           );
        }

        toast.success("Customer profile updated");
      } else {
        // Create Customer
        const res = await execute(
          `INSERT INTO customers (
             first_name, last_name, email, phone, date_of_birth, gender, customer_type, customer_segment, marketing_opt_in, notes
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
             formData.firstName, formData.lastName, formData.email, formData.phone,
             formData.dob || null, formData.gender, formData.type, formData.segment || null,
             formData.marketing ? 1 : 0, formData.notes
          ]
        );
        
        // Get ID
        const [{ id }] = await select<{ id: number }>("SELECT last_insert_rowid() as id");

        // Create Address
        if (formData.address1) {
           await execute(
             `INSERT INTO customer_addresses (customer_id, address_type, is_default, address_line1, address_line2, city, state_province, postal_code, country)
              VALUES (?, 'billing', 1, ?, ?, ?, ?, ?, ?)`,
             [id, formData.address1, formData.address2, formData.city, formData.state, formData.zip, formData.country]
           );
        }

        // Initialize Loyalty
        // Assume program_id 1 is default
        try {
           await execute("INSERT INTO customer_loyalty (customer_id, program_id, member_number) VALUES (?, 1, ?)", [id, `M-${id}-${Date.now().toString().slice(-4)}`]);
        } catch (e) {
           console.warn("Loyalty creation failed (maybe duplicate or no program)", e);
        }

        toast.success("Customer created successfully");
      }
      onSuccess();
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Failed to save customer. Email or Phone might be duplicate.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Tabs defaultValue="profile" className="w-full">
         <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="contact">Address & Contact</TabsTrigger>
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
         </TabsList>

         <TabsContent value="profile" className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                  <Label>First Name</Label>
                  <Input value={formData.firstName} onChange={e => setFormData({...formData, firstName: e.target.value})} placeholder="Optional" />
               </div>
               <div className="space-y-2">
                  <Label>Last Name</Label>
                  <Input value={formData.lastName} onChange={e => setFormData({...formData, lastName: e.target.value})} placeholder="Optional" />
               </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                  <Label>Date of Birth</Label>
                  <Input type="date" value={formData.dob} onChange={e => setFormData({...formData, dob: e.target.value})} />
               </div>
               <div className="space-y-2">
                  <Label>Gender</Label>
                  <Select value={formData.gender} onValueChange={v => setFormData({...formData, gender: v})}>
                     <SelectTrigger>
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="non_binary">Non-binary</SelectItem>
                        <SelectItem value="not_specified">Prefer not to say</SelectItem>
                     </SelectContent>
                  </Select>
               </div>
            </div>

            <div className="space-y-2">
               <Label>Notes</Label>
               <Textarea value={formData.notes} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormData({...formData, notes: e.target.value})} placeholder="Internal notes..." />
            </div>
         </TabsContent>

         <TabsContent value="contact" className="space-y-4 py-4">
             <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                  <Label>Phone <span className="text-destructive">*</span></Label>
                  <Input required type="tel" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} placeholder="Required" />
               </div>
               <div className="space-y-2">
                  <Label>Email</Label>
                  <Input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="Optional" />
               </div>
            </div>
            
            <div className="space-y-2">
               <Label>Address Line 1</Label>
               <Input value={formData.address1} onChange={e => setFormData({...formData, address1: e.target.value})} placeholder="Street address" />
            </div>
            <div className="space-y-2">
               <Label>Address Line 2</Label>
               <Input value={formData.address2} onChange={e => setFormData({...formData, address2: e.target.value})} placeholder="Apt, Suite, Unit" />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                  <Label>City</Label>
                  <Input value={formData.city} onChange={e => setFormData({...formData, city: e.target.value})} />
               </div>
               <div className="space-y-2">
                  <Label>State / Province</Label>
                  <Input value={formData.state} onChange={e => setFormData({...formData, state: e.target.value})} />
               </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                  <Label>Postal Code</Label>
                  <Input value={formData.zip} onChange={e => setFormData({...formData, zip: e.target.value})} />
               </div>
               <div className="space-y-2">
                  <Label>Country</Label>
                  <Input value={formData.country} onChange={e => setFormData({...formData, country: e.target.value})} />
               </div>
            </div>
         </TabsContent>

         <TabsContent value="preferences" className="space-y-4 py-4">
             <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                  <Label>Customer Type</Label>
                  <Select value={formData.type} onValueChange={v => setFormData({...formData, type: v})}>
                     <SelectTrigger>
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        <SelectItem value="retail">Retail</SelectItem>
                        <SelectItem value="wholesale">Wholesale</SelectItem>
                        <SelectItem value="vip">VIP</SelectItem>
                        <SelectItem value="employee">Employee</SelectItem>
                     </SelectContent>
                  </Select>
               </div>
               <div className="space-y-2">
                  <Label>Segment</Label>
                  <Select value={formData.segment || "none"} onValueChange={v => setFormData({...formData, segment: v === "none" ? "" : v})}>
                     <SelectTrigger>
                        <SelectValue placeholder="Select Segment" />
                     </SelectTrigger>
                     <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        <SelectItem value="big_spender">Big Spender</SelectItem>
                        <SelectItem value="frequent_buyer">Frequent Buyer</SelectItem>
                        <SelectItem value="at_risk">At Risk</SelectItem>
                     </SelectContent>
                  </Select>
               </div>
            </div>

            <div className="flex items-center space-x-2 pt-4">
               <Checkbox id="marketing" checked={formData.marketing} onCheckedChange={(c) => setFormData({...formData, marketing: c === true})} />
               <div className="grid gap-1.5 leading-none">
                 <Label htmlFor="marketing" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                   Marketing Opt-in
                 </Label>
                 <p className="text-sm text-muted-foreground">
                   Receive email updates and promotional offers.
                 </p>
               </div>
            </div>
         </TabsContent>
      </Tabs>
      
      <DialogFooter>
         <Button variant="outline" type="button" onClick={onSuccess}>Cancel</Button>
         <Button type="submit" disabled={submitting} className="bg-emerald-600 hover:bg-emerald-500">
            {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {customer ? "Update Customer" : "Create Customer"}
         </Button>
      </DialogFooter>
    </form>
  );
}

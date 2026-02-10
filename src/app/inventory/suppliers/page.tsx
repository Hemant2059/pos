"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  Search,
  Loader2,
  Building2,
  Phone,
  Mail,
  MapPin,
  Edit,
  Trash2,
} from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";

interface Supplier {
  supplier_id: number;
  supplier_code: string;
  name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  payment_terms: string;
  status: string;
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const data = await select<Supplier>(`
        SELECT * FROM suppliers 
        ORDER BY (status = 'active') DESC, name ASC
      `);
      setSuppliers(data);
    } catch (error) {
      console.error("Failed to load suppliers:", error);
      toast.error("Failed to load suppliers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredSuppliers = suppliers.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.supplier_code.toLowerCase().includes(q) ||
      (s.email && s.email.toLowerCase().includes(q))
    );
  });

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this supplier?")) return;
    try {
      try {
        await execute("DELETE FROM suppliers WHERE supplier_id = ?", [id]);
        toast.success("Supplier deleted");
      } catch {
        await execute(
          "UPDATE suppliers SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE supplier_id = ?",
          [id],
        );
        toast.success("Supplier set inactive");
      }
      fetchData();
    } catch (error) {
      toast.error("Failed to delete supplier");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Supplier Management
          </h1>
          <p className="text-muted-foreground">
            Manage your vendor contacts and relationships
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              Add Supplier
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add New Supplier</DialogTitle>
            </DialogHeader>
            <SupplierForm
              onSuccess={() => {
                setIsAddDialogOpen(false);
                fetchData();
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search suppliers..."
            className="pl-9 bg-muted/50"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          <Card className="col-span-full">
            <CardContent className="flex items-center justify-center h-32">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
            </CardContent>
          </Card>
        ) : filteredSuppliers.length === 0 ? (
          <Card className="col-span-full">
            <CardContent className="flex items-center justify-center h-32 text-muted-foreground">
              No suppliers found. Add one to get started.
            </CardContent>
          </Card>
        ) : (
          filteredSuppliers.map((supplier) => (
            <Card
              key={supplier.supplier_id}
              className="hover:shadow-md transition-shadow"
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-lg">{supplier.name}</h3>
                    <p className="text-xs text-muted-foreground font-mono">
                      {supplier.supplier_code}
                    </p>
                  </div>
                  <Badge
                    variant={
                      supplier.status === "active" ? "default" : "secondary"
                    }
                  >
                    {supplier.status === "active" ? "Active" : "Inactive"}
                  </Badge>
                </div>

                <div className="space-y-2 text-sm">
                  {supplier.contact_person && (
                    <div className="flex items-center text-muted-foreground">
                      <Building2 className="w-4 h-4 mr-2" />
                      {supplier.contact_person}
                    </div>
                  )}
                  {supplier.email && (
                    <div className="flex items-center text-muted-foreground">
                      <Mail className="w-4 h-4 mr-2" />
                      <a
                        href={`mailto:${supplier.email}`}
                        className="hover:text-emerald-500"
                      >
                        {supplier.email}
                      </a>
                    </div>
                  )}
                  {supplier.phone && (
                    <div className="flex items-center text-muted-foreground">
                      <Phone className="w-4 h-4 mr-2" />
                      {supplier.phone}
                    </div>
                  )}
                  {supplier.city && (
                    <div className="flex items-center text-muted-foreground">
                      <MapPin className="w-4 h-4 mr-2" />
                      {supplier.city}
                    </div>
                  )}
                </div>

                <div className="flex gap-2 mt-4 pt-4 border-t">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" className="flex-1">
                        <Edit className="w-3 h-3 mr-1" />
                        Edit
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Edit Supplier</DialogTitle>
                      </DialogHeader>
                      <SupplierForm supplier={supplier} onSuccess={fetchData} />
                    </DialogContent>
                  </Dialog>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(supplier.supplier_id)}
                    className="hover:text-destructive hover:border-destructive"
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

function SupplierForm({
  supplier,
  onSuccess,
}: {
  supplier?: Supplier;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    code: supplier?.supplier_code || "",
    name: supplier?.name || "",
    contactPerson: supplier?.contact_person || "",
    email: supplier?.email || "",
    phone: supplier?.phone || "",
    address: supplier?.address || "",
    city: supplier?.city || "",
    paymentTerms: supplier?.payment_terms || "",
    status: supplier?.status || "active",
  });

  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.code) {
      toast.error("Please fill in required fields");
      return;
    }

    setSubmitting(true);
    try {
      if (supplier) {
        // Update
        await execute(
          `UPDATE suppliers SET 
            supplier_code = ?, name = ?, contact_person = ?, email = ?, phone = ?,
            address = ?, city = ?, payment_terms = ?, status = ?, updated_at = CURRENT_TIMESTAMP
          WHERE supplier_id = ?`,
          [
            formData.code,
            formData.name,
            formData.contactPerson,
            formData.email,
            formData.phone,
            formData.address,
            formData.city,
            formData.paymentTerms,
            formData.status,
            supplier.supplier_id,
          ],
        );
        toast.success("Supplier updated");
      } else {
        // Create
        await execute(
          `INSERT INTO suppliers (
            supplier_code, name, contact_person, email, phone, address, city, payment_terms, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            formData.code,
            formData.name,
            formData.contactPerson,
            formData.email,
            formData.phone,
            formData.address,
            formData.city,
            formData.paymentTerms,
            formData.status,
          ],
        );
        toast.success("Supplier created");
      }
      onSuccess();
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Failed to save supplier");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>
            Supplier Code <span className="text-destructive">*</span>
          </Label>
          <Input
            required
            value={formData.code}
            onChange={(e) => setFormData({ ...formData, code: e.target.value })}
            placeholder="e.g. SUP-001"
          />
        </div>
        <div className="space-y-2">
          <Label>
            Company Name <span className="text-destructive">*</span>
          </Label>
          <Input
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g. ABC Distributors"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Contact Person</Label>
          <Input
            value={formData.contactPerson}
            onChange={(e) =>
              setFormData({ ...formData, contactPerson: e.target.value })
            }
          />
        </div>
        <div className="space-y-2">
          <Label>Email</Label>
          <Input
            type="email"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Phone</Label>
          <Input
            value={formData.phone}
            onChange={(e) =>
              setFormData({ ...formData, phone: e.target.value })
            }
          />
        </div>
        <div className="space-y-2">
          <Label>City</Label>
          <Input
            value={formData.city}
            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Address</Label>
        <Textarea
          value={formData.address}
          onChange={(e) =>
            setFormData({ ...formData, address: e.target.value })
          }
          rows={2}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Payment Terms</Label>
          <Input
            value={formData.paymentTerms}
            onChange={(e) =>
              setFormData({ ...formData, paymentTerms: e.target.value })
            }
            placeholder="e.g. Net 30"
          />
        </div>
        <div className="space-y-2">
          <Label>Status</Label>
          <div className="flex items-center space-x-2 pt-2">
            <input
              type="checkbox"
              id="active"
              checked={formData.status === "active"}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  status: e.target.checked ? "active" : "inactive",
                })
              }
              className="w-4 h-4"
            />
            <label htmlFor="active" className="text-sm">
              Active
            </label>
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" type="button" onClick={onSuccess}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={submitting}
          className="bg-emerald-600 hover:bg-emerald-700"
        >
          {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {supplier ? "Update Supplier" : "Create Supplier"}
        </Button>
      </DialogFooter>
    </form>
  );
}

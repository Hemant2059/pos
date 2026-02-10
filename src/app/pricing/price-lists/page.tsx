"use client";

import { useState, useEffect } from "react";
import { Plus, Search, Loader2, Tags, Edit, Trash2, DollarSign } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";

interface PriceList {
  price_list_id: number;
  name: string;
  description: string;
  customer_type: string;
  is_active: number;
  start_date: string;
  end_date: string;
  item_count: number;
}

export default function PriceListsPage() {
  const [priceLists, setPriceLists] = useState<PriceList[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const data = await select<PriceList>(`
        SELECT 
          pl.*,
          COUNT(pli.price_item_id) as item_count
        FROM price_lists pl
        LEFT JOIN price_list_items pli ON pl.price_list_id = pli.price_list_id
        GROUP BY pl.price_list_id
        ORDER BY pl.priority DESC, pl.created_at DESC
      `);
      setPriceLists(data);
    } catch (error) {
      console.error("Failed to load price lists:", error);
      toast.error("Failed to load price lists");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredLists = priceLists.filter((pl) =>
    pl.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this price list? All associated items will also be deleted.")) return;
    try {
      await execute("DELETE FROM price_list_items WHERE price_list_id = ?", [id]);
      await execute("DELETE FROM price_lists WHERE price_list_id = ?", [id]);
      toast.success("Price list deleted");
      fetchData();
    } catch (error) {
      toast.error("Failed to delete price list");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Price Lists</h1>
          <p className="text-muted-foreground">Manage custom pricing for different customer tiers</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              New Price List
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Price List</DialogTitle>
            </DialogHeader>
            <PriceListForm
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
            placeholder="Search price lists..."
            className="pl-9 bg-muted/50"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="border border-border/40 rounded-lg overflow-hidden bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30 hover:bg-muted/30">
              <TableHead>Name</TableHead>
              <TableHead>Customer Type</TableHead>
              <TableHead>Valid Period</TableHead>
              <TableHead className="text-center">Items</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-center">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-500" />
                  Loading price lists...
                </TableCell>
              </TableRow>
            ) : filteredLists.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                  No price lists found. Create one to get started.
                </TableCell>
              </TableRow>
            ) : (
              filteredLists.map((pl) => (
                <TableRow key={pl.price_list_id}>
                  <TableCell>
                    <div className="font-semibold">{pl.name}</div>
                    {pl.description && (
                      <div className="text-xs text-muted-foreground">{pl.description}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{pl.customer_type || "All"}</Badge>
                  </TableCell>
                  <TableCell className="text-sm">
                    {pl.start_date && pl.end_date ? (
                      <div>
                        {format(new Date(pl.start_date), "MMM d, yyyy")} -{" "}
                        {format(new Date(pl.end_date), "MMM d, yyyy")}
                      </div>
                    ) : (
                      "No expiry"
                    )}
                  </TableCell>
                  <TableCell className="text-center">{pl.item_count}</TableCell>
                  <TableCell>
                    <Badge variant={pl.is_active ? "default" : "secondary"}>
                      {pl.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-2">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm">
                            <Edit className="w-3 h-3 mr-1" />
                            Edit
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl">
                          <DialogHeader>
                            <DialogTitle>Edit Price List</DialogTitle>
                          </DialogHeader>
                          <PriceListForm priceList={pl} onSuccess={fetchData} />
                        </DialogContent>
                      </Dialog>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(pl.price_list_id)}
                        className="hover:text-destructive hover:border-destructive"
                      >
                        <Trash2 className="w-3 h-3" />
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

function PriceListForm({
  priceList,
  onSuccess,
}: {
  priceList?: PriceList;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    name: priceList?.name || "",
    description: priceList?.description || "",
    customerType: priceList?.customer_type || "",
    startDate: priceList?.start_date || "",
    endDate: priceList?.end_date || "",
    isActive: priceList?.is_active !== 0,
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) {
      toast.error("Please enter a name");
      return;
    }

    setSubmitting(true);
    try {
      if (priceList) {
        await execute(
          `UPDATE price_lists SET 
            name = ?, description = ?, customer_type = ?, start_date = ?, end_date = ?,
            is_active = ?, updated_at = CURRENT_TIMESTAMP
          WHERE price_list_id = ?`,
          [
            formData.name,
            formData.description,
            formData.customerType,
            formData.startDate || null,
            formData.endDate || null,
            formData.isActive ? 1 : 0,
            priceList.price_list_id,
          ]
        );
        toast.success("Price list updated");
      } else {
        await execute(
          `INSERT INTO price_lists (name, description, customer_type, start_date, end_date, is_active)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            formData.name,
            formData.description,
            formData.customerType,
            formData.startDate || null,
            formData.endDate || null,
            formData.isActive ? 1 : 0,
          ]
        );
        toast.success("Price list created");
      }
      onSuccess();
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Failed to save price list");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Name *</Label>
        <Input
          required
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="e.g. Wholesale Pricing"
        />
      </div>

      <div className="space-y-2">
        <Label>Description</Label>
        <Textarea
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          rows={2}
          placeholder="Brief description..."
        />
      </div>

      <div className="space-y-2">
        <Label>Customer Type</Label>
        <Select value={formData.customerType} onValueChange={(v) => setFormData({ ...formData, customerType: v })}>
          <SelectTrigger>
            <SelectValue placeholder="Select customer type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="retail">Retail</SelectItem>
            <SelectItem value="wholesale">Wholesale</SelectItem>
            <SelectItem value="vip">VIP</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Start Date</Label>
          <Input
            type="date"
            value={formData.startDate}
            onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>End Date</Label>
          <Input
            type="date"
            value={formData.endDate}
            onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
          />
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id="active"
          checked={formData.isActive}
          onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
          className="w-4 h-4"
        />
        <label htmlFor="active" className="text-sm">
          Active
        </label>
      </div>

      <DialogFooter>
        <Button variant="outline" type="button" onClick={onSuccess}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700">
          {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {priceList ? "Update" : "Create"} Price List
        </Button>
      </DialogFooter>
    </form>
  );
}

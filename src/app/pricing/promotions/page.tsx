"use client";

import { useState, useEffect } from "react";
import { Plus, Search, Loader2, Gift, Edit, Trash2, Tag, Calendar } from "lucide-react";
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
import { Card, CardContent } from "@/components/ui/card";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";

interface Promotion {
  promotion_id: number;
  promotion_code: string;
  name: string;
  description: string;
  promotion_type: string;
  discount_value: number;
  start_date: string;
  end_date: string;
  is_active: number;
  times_used: number;
  total_usage_limit: number;
}

export default function PromotionsPage() {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const data = await select<Promotion>(`
        SELECT * FROM promotions 
        ORDER BY created_at DESC
      `);
      setPromotions(data);
    } catch (error) {
      console.error("Failed to load promotions:", error);
      toast.error("Failed to load promotions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredPromotions = promotions.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.promotion_code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this promotion? If blocked, it will be deactivated.")) return;
    try {
      try {
        await execute("DELETE FROM promotion_products WHERE promotion_id = ?", [id]);
        await execute("DELETE FROM promotions WHERE promotion_id = ?", [id]);
        toast.success("Promotion deleted");
      } catch {
        await execute("UPDATE promotions SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE promotion_id = ?", [id]);
        toast.success("Promotion deactivated");
      }
      fetchData();
    } catch (error) {
      toast.error("Failed to delete promotion");
    }
  };

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      percentage_discount: "% Off",
      fixed_amount: "$ Off",
      buy_x_get_y: "BOGO",
      bundle: "Bundle",
    };
    return labels[type] || type;
  };

  const isActive = (promo: Promotion) => {
    if (!promo.is_active) return false;
    const now = new Date();
    const start = new Date(promo.start_date);
    const end = new Date(promo.end_date);
    return now >= start && now <= end;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Promotions & Discounts</h1>
          <p className="text-muted-foreground">Create and manage promotional campaigns</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              New Promotion
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Promotion</DialogTitle>
            </DialogHeader>
            <PromotionForm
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
            placeholder="Search promotions..."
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
        ) : filteredPromotions.length === 0 ? (
          <Card className="col-span-full">
            <CardContent className="flex items-center justify-center h-32 text-muted-foreground">
              No promotions found. Create one to get started.
            </CardContent>
          </Card>
        ) : (
          filteredPromotions.map((promo) => (
            <Card key={promo.promotion_id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="font-bold text-lg">{promo.name}</h3>
                    <p className="text-xs text-muted-foreground font-mono mt-1">
                      {promo.promotion_code}
                    </p>
                  </div>
                  <Badge variant={isActive(promo) ? "default" : "secondary"}>
                    {isActive(promo) ? "Active" : "Inactive"}
                  </Badge>
                </div>

                {promo.description && (
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                    {promo.description}
                  </p>
                )}

                <div className="space-y-2 text-sm mb-4">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Type:</span>
                    <Badge variant="outline">{getTypeLabel(promo.promotion_type)}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Discount:</span>
                    <span className="font-semibold text-emerald-600">
                      {promo.promotion_type === "percentage_discount"
                        ? `${promo.discount_value}%`
                        : `$${promo.discount_value}`}
                    </span>
                  </div>
                  <div className="flex items-center text-muted-foreground">
                    <Calendar className="w-3 h-3 mr-2" />
                    <span className="text-xs">
                      {format(new Date(promo.start_date), "MMM d")} -{" "}
                      {format(new Date(promo.end_date), "MMM d, yyyy")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Usage:</span>
                    <span className="text-xs">
                      {promo.times_used} / {promo.total_usage_limit || "∞"}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 pt-4 border-t">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" className="flex-1">
                        <Edit className="w-3 h-3 mr-1" />
                        Edit
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Edit Promotion</DialogTitle>
                      </DialogHeader>
                      <PromotionForm promotion={promo} onSuccess={fetchData} />
                    </DialogContent>
                  </Dialog>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(promo.promotion_id)}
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

function PromotionForm({
  promotion,
  onSuccess,
}: {
  promotion?: Promotion;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    code: promotion?.promotion_code || "",
    name: promotion?.name || "",
    description: promotion?.description || "",
    type: promotion?.promotion_type || "percentage_discount",
    value: promotion?.discount_value?.toString() || "",
    startDate: promotion?.start_date || "",
    endDate: promotion?.end_date || "",
    usageLimit: promotion?.total_usage_limit?.toString() || "",
    isActive: promotion?.is_active !== 0,
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code || !formData.name || !formData.value) {
      toast.error("Please fill in required fields");
      return;
    }

    setSubmitting(true);
    try {
      if (promotion) {
        await execute(
          `UPDATE promotions SET 
            promotion_code = ?, name = ?, description = ?, promotion_type = ?,
            discount_value = ?, start_date = ?, end_date = ?, total_usage_limit = ?,
            is_active = ?, updated_at = CURRENT_TIMESTAMP
          WHERE promotion_id = ?`,
          [
            formData.code,
            formData.name,
            formData.description,
            formData.type,
            parseFloat(formData.value),
            formData.startDate,
            formData.endDate,
            formData.usageLimit ? parseInt(formData.usageLimit) : null,
            formData.isActive ? 1 : 0,
            promotion.promotion_id,
          ]
        );
        toast.success("Promotion updated");
      } else {
        await execute(
          `INSERT INTO promotions (
            promotion_code, name, description, promotion_type, discount_value,
            start_date, end_date, total_usage_limit, is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            formData.code,
            formData.name,
            formData.description,
            formData.type,
            parseFloat(formData.value),
            formData.startDate,
            formData.endDate,
            formData.usageLimit ? parseInt(formData.usageLimit) : null,
            formData.isActive ? 1 : 0,
          ]
        );
        toast.success("Promotion created");
      }
      onSuccess();
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Failed to save promotion");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Promotion Code *</Label>
          <Input
            required
            value={formData.code}
            onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
            placeholder="e.g. SUMMER2024"
          />
        </div>
        <div className="space-y-2">
          <Label>Name *</Label>
          <Input
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g. Summer Sale"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Description</Label>
        <Textarea
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          rows={2}
          placeholder="Brief description of the promotion..."
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Type *</Label>
          <Select value={formData.type} onValueChange={(v) => setFormData({ ...formData, type: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="percentage_discount">Percentage Discount</SelectItem>
              <SelectItem value="fixed_amount">Fixed Amount Off</SelectItem>
              <SelectItem value="buy_x_get_y">Buy X Get Y</SelectItem>
              <SelectItem value="bundle">Bundle Deal</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Discount Value *</Label>
          <Input
            type="number"
            step="0.01"
            required
            value={formData.value}
            onChange={(e) => setFormData({ ...formData, value: e.target.value })}
            placeholder={formData.type === "percentage_discount" ? "e.g. 10" : "e.g. 5.00"}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Start Date *</Label>
          <Input
            type="datetime-local"
            required
            value={formData.startDate}
            onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>End Date *</Label>
          <Input
            type="datetime-local"
            required
            value={formData.endDate}
            onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Total Usage Limit (leave empty for unlimited)</Label>
        <Input
          type="number"
          min="1"
          value={formData.usageLimit}
          onChange={(e) => setFormData({ ...formData, usageLimit: e.target.value })}
          placeholder="Unlimited"
        />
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
          {promotion ? "Update" : "Create"} Promotion
        </Button>
      </DialogFooter>
    </form>
  );
}

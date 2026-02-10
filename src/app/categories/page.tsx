"use client";

import React, { useState, useEffect } from "react";
import { 
  Plus, 
  Search, 
  Pencil, 
  Trash2, 
  ChevronLeft,
  Loader2,
  Package,
  Laptop,
  Shirt,
  Coffee,
  Smartphone,
  Watch,
  Gamepad,
  Headphones,
  Music,
  Camera,
  Layers,
  Tag,
  Box,
  LayoutGrid
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter,
  DialogDescription 
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { select, execute } from "@/lib/database";
import Link from "next/link";

interface Category {
  category_id: number;
  category_code: string;
  name: string;
  description: string;
  color?: string;
  icon?: string;
  is_active: number;
  product_count?: number;
}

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

const COLOR_OPTIONS = [
  { name: "Emerald", value: "#10b981" },
  { name: "Blue", value: "#3b82f6" },
  { name: "Rose", value: "#f43f5e" },
  { name: "Amber", value: "#f59e0b" },
  { name: "Violet", value: "#8b5cf6" },
  { name: "Cyan", value: "#06b6d4" },
  { name: "Orange", value: "#f97316" },
  { name: "Slate", value: "#64748b" },
];

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      let data: Category[] = [];
      try {
        data = await select<Category>(`
          SELECT c.*, COUNT(p.product_id) as product_count
          FROM categories c
          LEFT JOIN products p ON c.category_id = p.category_id
          GROUP BY c.category_id
          ORDER BY c.name ASC
        `);
      } catch (dbErr) {
        console.warn("Categories visual fields missing in admin, falling back", dbErr);
        data = await select<Category>(`
          SELECT category_id, category_code, name, description, is_active, COUNT(p.product_id) as product_count
          FROM categories c
          LEFT JOIN products p ON c.category_id = p.category_id
          GROUP BY c.category_id
          ORDER BY c.name ASC
        `);
      }
      setCategories(data);
    } catch (error) {
      console.error("Fetch error:", error);
      toast.error("Failed to load categories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleDelete = async (id: number) => {
    try {
      await execute("UPDATE categories SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE category_id = ?", [id]);
      toast.success("Category set inactive");
      fetchCategories();
    } catch (error) {
      toast.error("Failed to delete category");
    }
  };

  const filteredCategories = categories.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.category_code?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/pos">
            <Button variant="ghost" size="icon" className="rounded-full">
              <ChevronLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Product Categories</h1>
            <p className="text-muted-foreground text-sm">Organize your products for faster navigation</p>
          </div>
        </div>

        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-500/20">
              <Plus className="w-4 h-4 mr-2" />
              New Category
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Create New Category</DialogTitle>
            </DialogHeader>
            <CategoryForm 
              onSuccess={() => {
                setIsAddDialogOpen(false);
                fetchCategories();
              }} 
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center gap-4 bg-card/50 p-4 rounded-xl border border-border/40 backdrop-blur-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search categories..." 
            className="pl-10 bg-background/50 border-border/40 focus:ring-emerald-500/20"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="rounded-xl border border-border/40 bg-card overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="w-[100px]">Icon</TableHead>
              <TableHead>Category Name</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-center">Products</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                    Loading categories...
                </TableCell>
              </TableRow>
            ) : filteredCategories.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center text-muted-foreground italic">
                  No categories found.
                </TableCell>
              </TableRow>
            ) : (
              filteredCategories.map((doc) => {
                const IconComp = ICON_OPTIONS.find(i => i.name === doc.icon)?.icon || Package;
                return (
                  <TableRow key={doc.category_id} className="group hover:bg-muted/20">
                    <TableCell>
                      <div 
                        className="w-10 h-10 rounded-lg flex items-center justify-center text-white shadow-sm"
                        style={{ backgroundColor: doc.color || "#10b981" }}
                      >
                        <IconComp className="w-5 h-5" />
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{doc.name}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{doc.category_code}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground text-xs">{doc.description}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant="secondary">{doc.product_count || 0}</Badge>
                    </TableCell>
                    <TableCell>
                      {doc.is_active ? (
                        <Badge className="bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border-none">Active</Badge>
                      ) : (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-emerald-500">
                              <Pencil className="w-4 h-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-xl">
                             <DialogHeader>
                               <DialogTitle>Edit Category</DialogTitle>
                             </DialogHeader>
                             <CategoryForm 
                               category={doc} 
                               onSuccess={() => fetchCategories()} 
                             />
                          </DialogContent>
                        </Dialog>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Deactivate Category</DialogTitle>
                              <DialogDescription>
                                Are you sure you want to deactivate <strong>{doc.name}</strong>? 
                                This will hide it from the POS but existing products will remain.
                              </DialogDescription>
                            </DialogHeader>
                            <DialogFooter className="gap-2 sm:gap-0">
                              <DialogTrigger asChild>
                                <Button variant="ghost">Cancel</Button>
                              </DialogTrigger>
                              <Button 
                                variant="destructive" 
                                onClick={() => handleDelete(doc.category_id)}
                              >
                                Deactivate Category
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function CategoryForm({ 
  category, 
  onSuccess 
}: { 
  category?: Category, 
  onSuccess: () => void 
}) {
  const [formData, setFormData] = useState({
    name: category?.name || "",
    code: category?.category_code || "",
    description: category?.description || "",
    color: category?.color || "#10b981",
    icon: category?.icon || "Package",
    isActive: category?.is_active === 0 ? false : true
  });
  
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (category) {
        await execute(
          `UPDATE categories SET 
             name = ?, category_code = ?, description = ?, color = ?, icon = ?, is_active = ?,
             updated_at = CURRENT_TIMESTAMP 
           WHERE category_id = ?`,
          [
            formData.name, formData.code, formData.description, formData.color, formData.icon, formData.isActive ? 1 : 0,
            category.category_id
          ]
        );
        toast.success("Category updated");
      } else {
        await execute(
          `INSERT INTO categories (name, category_code, description, color, icon, is_active) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [formData.name, formData.code || formData.name.toUpperCase().replace(/\s+/g, '_'), formData.description, formData.color, formData.icon, formData.isActive ? 1 : 0]
        );
        toast.success("Category created");
      }
      onSuccess();
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Failed to save. Check if Code is unique.");
    } finally {
      setSubmitting(false);
    }
  };

  const IconComp = ICON_OPTIONS.find(i => i.name === formData.icon)?.icon || Package;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pt-4">
      <div className="flex flex-col md:flex-row gap-6">
        <div className="flex-1 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Category Name <span className="text-destructive">*</span></Label>
              <Input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. Electronics" />
            </div>
            <div className="space-y-2">
              <Label>Category Code</Label>
              <Input value={formData.code} onChange={e => setFormData({...formData, code: e.target.value})} placeholder="e.g. ELEC-001" />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Describe this category..." className="resize-none h-20" />
          </div>
        </div>

        <div className="w-full md:w-48 space-y-2">
          <Label className="text-xs text-muted-foreground uppercase tracking-wider">Preview</Label>
          <div 
            className="aspect-square rounded-xl flex flex-col items-center justify-center text-white shadow-xl animate-in zoom-in-95 duration-300"
            style={{ backgroundColor: formData.color }}
          >
            <IconComp className="w-12 h-12 mb-3" />
            <span className="font-bold text-sm text-center px-2 line-clamp-2">{formData.name || "Preview"}</span>
          </div>
          <p className="text-[10px] text-center text-muted-foreground italic mt-2">
            This is how it will appear in the POS grid.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <Label>Visual Branding</Label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 rounded-xl border border-border/40 bg-muted/20">
          <div className="space-y-3">
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Icon Selection</Label>
            <div className="grid grid-cols-5 gap-2">
              {ICON_OPTIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => setFormData({...formData, icon: item.name})}
                    className={`p-2 rounded-lg flex items-center justify-center transition-all ${
                      formData.icon === item.name 
                        ? "bg-emerald-500 text-white shadow-md ring-2 ring-emerald-500/20" 
                        : "bg-background border border-border/40 hover:border-emerald-500/50 text-muted-foreground"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Color Palette</Label>
            <div className="grid grid-cols-4 gap-2">
              {COLOR_OPTIONS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  onClick={() => setFormData({...formData, color: color.value})}
                  className={`w-full h-8 rounded-lg transition-all ${
                    formData.color === color.value 
                      ? "ring-2 ring-offset-2 ring-offset-background ring-emerald-500 scale-110 shadow-sm" 
                      : "hover:scale-105"
                  }`}
                  style={{ backgroundColor: color.value }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Checkbox 
          id="isActive" 
          checked={formData.isActive} 
          onCheckedChange={(v: boolean) => setFormData({...formData, isActive: v})}
        />
        <Label htmlFor="isActive" className="cursor-pointer text-sm">Active and visible in POS</Label>
      </div>

      <DialogFooter>
        <Button type="submit" disabled={submitting} className="w-full bg-emerald-600 hover:bg-emerald-500 mt-2">
          {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {category ? "Update Category" : "Create Category"}
        </Button>
      </DialogFooter>
    </form>
  );
}

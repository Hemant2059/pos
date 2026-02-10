"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  Package,
  Tag,
  AlertCircle,
  Barcode,
  AlertTriangle,
  Image as ImageIcon,
  Download,
  FileSpreadsheet,
  FileText as FilePdfIcon,
  UploadCloud
} from "lucide-react";
import { exportToCSV, exportToExcel, exportToPDF } from "@/lib/export";
import { saveLocalImage, getLocalImageUrl } from "@/lib/storage";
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
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";

interface Category {
  category_id: number;
  name: string;
}

interface Brand {
  brand_id: number;
  name: string;
}

interface Product {
  product_id: number;
  sku: string;
  product_name: string;
  description: string;
  category_id: number | null;
  category_name: string | null;
  brand_id: number | null;
  brand_name: string | null;
  cost_price: number;
  retail_price: number;
  tax_rate: number;
  quantity_on_hand: number;
  reorder_level: number;
  status: string;
  image_url: string | null;
  barcode: string | null;
  has_warranty: number;
  has_variants: boolean;
  is_bundle: boolean;
}

interface ProductBundleItem {
  product_id: number;
  product_name: string;
  quantity: number;
}

interface ProductVariant {
  variant_id?: number;
  variant_sku: string;
  variant_name: string;
  cost_price: number;
  retail_price: number;
  quantity: number;
  attribute_values: { [key: string]: string }; // attribute_name -> value
}

interface Attribute {
  name: string;
  values: string[];
}

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      let productData: Product[] = [];
      try {
        productData = await select<Product>(`
          SELECT 
            p.product_id, p.sku, p.barcode, p.product_name, p.description, p.status, p.image_url, p.has_warranty,
            p.category_id, c.name as category_name,
            p.brand_id, b.name as brand_name,
            p.cost_price, p.retail_price, p.tax_rate, p.reorder_level,
            COALESCE(SUM(i.quantity_on_hand), 0) as quantity_on_hand
          FROM products p
          LEFT JOIN inventory i ON p.product_id = i.product_id
          LEFT JOIN categories c ON p.category_id = c.category_id
          LEFT JOIN brands b ON p.brand_id = b.brand_id
          GROUP BY p.product_id
          ORDER BY p.updated_at DESC
        `);
      } catch {
        const fallbackRows = await select<any>(`
          SELECT 
            p.product_id, p.sku, p.barcode, p.product_name, p.description, p.status,
            p.category_id, c.name as category_name,
            p.brand_id, b.name as brand_name,
            p.cost_price, p.retail_price, p.tax_rate, p.reorder_level,
            COALESCE(SUM(i.quantity_on_hand), 0) as quantity_on_hand
          FROM products p
          LEFT JOIN inventory i ON p.product_id = i.product_id
          LEFT JOIN categories c ON p.category_id = c.category_id
          LEFT JOIN brands b ON p.brand_id = b.brand_id
          GROUP BY p.product_id
          ORDER BY p.updated_at DESC
        `);
        productData = fallbackRows.map((r: any) => ({
          ...r,
          image_url: null,
          has_warranty: 0,
        }));
      }
      setProducts(productData);

      // Fetch Metadata for Form
      const catData = await select<Category>(
        "SELECT category_id, name FROM categories WHERE is_active = 1 ORDER BY name",
      );
      setCategories(catData);

      const brandData = await select<Brand>(
        "SELECT brand_id, name FROM brands WHERE is_active = 1 ORDER BY name",
      );
      setBrands(brandData);
    } catch (error) {
      console.error("Failed to load inventory data:", error);
      toast.error("Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleExport = (type: 'csv' | 'excel' | 'pdf') => {
    const headers = ["SKU", "Product Name", "Category", "Brand", "Cost", "Retail", "Stock", "Status"];
    const data = filteredProducts.map(p => [
      p.sku,
      p.product_name,
      p.category_name || "Uncategorized",
      p.brand_name || "-",
      p.cost_price.toFixed(2),
      p.retail_price.toFixed(2),
      p.quantity_on_hand,
      p.status
    ]);

    const config = {
      filename: `inventory_export_${new Date().toISOString().split('T')[0]}`,
      title: "Inventory Report",
      headers,
      data
    };

    if (type === 'csv') exportToCSV(config);
    else if (type === 'excel') exportToExcel(config);
    else exportToPDF(config);
    
    toast.success(`${type.toUpperCase()} Exported successfully`);
  };

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredProducts = products.filter(
    (p) =>
      p.product_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.category_name &&
        p.category_name.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  const handleDelete = async (id: number) => {
    try {
      await execute(
        "UPDATE products SET status = 'archived', updated_at = CURRENT_TIMESTAMP WHERE product_id = ?",
        [id],
      );
      toast.success("Product archived");
      fetchData();
    } catch (error) {
      toast.error("Failed to delete product");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Product Management
          </h1>
          <p className="text-muted-foreground">
            Manage catalog, pricing, and stock levels.
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-500/10">
              <Plus className="w-4 h-4 mr-2" />
              Add Product
            </Button>
          </DialogTrigger>
          <div className="flex items-center gap-2 border-l border-border/40 pl-4">
             <Button variant="outline" size="sm" onClick={() => handleExport('csv')} className="h-9 px-3">
                <Download className="w-4 h-4 mr-2 text-emerald-500" />
                CSV
             </Button>
             <Button variant="outline" size="sm" onClick={() => handleExport('excel')} className="h-9 px-3">
                <FileSpreadsheet className="w-4 h-4 mr-2 text-emerald-500" />
                Excel
             </Button>
             <Button variant="outline" size="sm" onClick={() => handleExport('pdf')} className="h-9 px-3">
                <FilePdfIcon className="w-4 h-4 mr-2 text-emerald-500" />
                PDF
             </Button>
          </div>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Add New Product</DialogTitle>
            </DialogHeader>
            <ProductForm
              categories={categories}
              brands={brands}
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
            placeholder="Search by Name, SKU, or Category..."
            className="pl-9 bg-card border-border/40"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="border border-border/40 rounded-xl overflow-hidden bg-card/60 backdrop-blur-sm shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50 transition-none">
              <TableHead className="w-[80px]">Image</TableHead>
              <TableHead className="w-[120px]">SKU</TableHead>
              <TableHead>Product Info</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Retail Price</TableHead>
              <TableHead className="text-center">Stock</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="h-48 text-center text-muted-foreground"
                >
                  <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-emerald-500" />
                  <p className="font-medium animate-pulse">
                    Loading items catalog...
                  </p>
                </TableCell>
              </TableRow>
            ) : filteredProducts.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="h-48 text-center text-muted-foreground italic"
                >
                  <Package className="w-12 h-12 mx-auto mb-4 opacity-10" />
                  No products found. Add one to get started.
                </TableCell>
              </TableRow>
            ) : (
              filteredProducts.map((product) => (
                <TableRow
                  key={`inv-row-${product.product_id}`}
                  className="group hover:bg-emerald-500/2 transition-colors"
                >
                  <TableCell>
                    <div className="w-12 h-12 rounded-lg bg-muted/50 border border-border/20 overflow-hidden flex items-center justify-center shrink-0">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.product_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-muted-foreground/30" />
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs font-bold text-muted-foreground">
                    {product.sku}
                  </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <div className="font-bold text-sm text-foreground group-hover:text-emerald-500 transition-colors uppercase tracking-tight">
                          {product.product_name}
                        </div>
                        <div className="flex gap-2 items-center mt-1">
                          <Badge
                            variant="outline"
                            className="font-black uppercase text-[10px] tracking-tighter border-emerald-500/20 bg-emerald-500/5 text-emerald-600"
                          >
                            {product.category_name || "Uncategorized"}
                          </Badge>
                          {product.has_variants && (
                            <Badge variant="secondary" className="text-[9px] h-4 px-1 bg-purple-100 text-purple-700 border-purple-200">
                              VARIANTS
                            </Badge>
                          )}
                        </div>
                      </div>
                    </TableCell>
                  <TableCell className="text-right font-black text-foreground">
                    ${product.retail_price.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex flex-col items-center">
                      <Badge
                        variant={
                          product.quantity_on_hand <= product.reorder_level
                            ? "destructive"
                            : "secondary"
                        }
                        className="font-black"
                      >
                        {product.quantity_on_hand}
                      </Badge>
                      {product.quantity_on_hand <= product.reorder_level && (
                        <span className="text-[9px] text-destructive flex items-center mt-1 font-black uppercase tracking-tighter">
                          <AlertTriangle className="w-2.5 h-2.5 mr-1" /> Low
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:text-emerald-500 hover:bg-emerald-500/10"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-3xl">
                          <DialogHeader>
                            <DialogTitle>Edit Product</DialogTitle>
                          </DialogHeader>
                          <ProductForm
                            product={product}
                            categories={categories}
                            brands={brands}
                            onSuccess={() => fetchData()}
                          />
                        </DialogContent>
                      </Dialog>
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Archive Product</DialogTitle>
                            <DialogDescription>
                              Are you sure you want to archive <strong>{product.product_name}</strong>? 
                              This will remove it from the active catalog but keep it in the database for historical records.
                            </DialogDescription>
                          </DialogHeader>
                          <DialogFooter className="gap-2 sm:gap-0">
                            <DialogTrigger asChild>
                              <Button variant="ghost">Cancel</Button>
                            </DialogTrigger>
                            <Button 
                              variant="destructive" 
                              onClick={() => handleDelete(product.product_id)}
                            >
                              Archive Product
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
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

function ProductForm({
  product,
  onSuccess,
  categories,
  brands,
}: {
  product?: Product;
  onSuccess: () => void;
  categories: Category[];
  brands: Brand[];
}): React.ReactElement {
  const [formData, setFormData] = useState({
    name: product?.product_name || "",
    sku: product?.sku || "",
    description: product?.description || "",
    categoryId: product?.category_id?.toString() || "",
    brandId: product?.brand_id?.toString() || "",
    costPrice: product?.cost_price?.toString() || "0",
    retailPrice: product?.retail_price.toString() || "0",
    taxRate: product?.tax_rate.toString() || "0",
    stock: product?.quantity_on_hand.toString() || "0",
    reorderLevel: product?.reorder_level?.toString() || "5",
    status: product?.status || "active",
    imageUrl: product?.image_url || "",
    barcode: product?.barcode || "",
    hasWarranty: !!product?.has_warranty,
    hasVariants: !!product?.has_variants,
    isBundle: !!product?.is_bundle,
  });

  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [bundleItems, setBundleItems] = useState<ProductBundleItem[]>([]);
  const [allProducts, setAllProducts] = useState<{product_id: number, product_name: string}[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchSimpleProducts();
  }, []);

  const fetchSimpleProducts = async () => {
    try {
      const data = await select<any>("SELECT product_id, product_name FROM products WHERE is_bundle = 0 AND status = 'active' ORDER BY product_name");
      setAllProducts(data);
    } catch (err) {
      console.error("Failed to fetch product list for bundles", err);
    }
  };

  useEffect(() => {
    if (product?.product_id) {
       fetchVariants();
       if (product.is_bundle) fetchBundleItems();
    }
  }, [product]);

  const fetchBundleItems = async () => {
    try {
      const items = await select<any>(`
        SELECT bi.product_id, p.product_name, bi.quantity
        FROM product_bundle_items bi
        JOIN products p ON bi.product_id = p.product_id
        JOIN product_bundles b ON bi.bundle_id = b.bundle_id
        WHERE b.product_id = ?
      `, [product!.product_id]);
      setBundleItems(items);
    } catch (err) {
      console.error("Failed to fetch bundle items:", err);
    }
  };

  const fetchVariants = async () => {
    try {
      // 1. Fetch Variants
      const variantData = await select<any>(`
        SELECT pv.*, COALESCE(i.quantity_on_hand, 0) as quantity
        FROM product_variants pv
        LEFT JOIN inventory i ON pv.variant_id = i.variant_id
        WHERE pv.product_id = ?
      `, [product!.product_id]);

      // 2. Fetch Attribute Values for each variant
      const enhancedVariants = await Promise.all(variantData.map(async (v: any) => {
        const attrValues = await select<any>(`
          SELECT pa.name as attr_name, pav.value
          FROM product_variant_attribute_values pvav
          JOIN product_attribute_values pav ON pvav.attribute_value_id = pav.attribute_value_id
          JOIN product_attributes pa ON pav.attribute_id = pa.attribute_id
          WHERE pvav.variant_id = ?
        `, [v.variant_id]);

        const mappedAttrs: { [key: string]: string } = {};
        attrValues.forEach(av => {
          mappedAttrs[av.attr_name] = av.value;
        });

        return {
          variant_id: v.variant_id,
          variant_sku: v.variant_sku,
          variant_name: v.variant_name,
          cost_price: v.cost_price,
          retail_price: v.retail_price,
          quantity: v.quantity,
          attribute_values: mappedAttrs
        } as ProductVariant;
      }));

      setVariants(enhancedVariants);

      // 3. Reconstruct attributes list from variants
      const attrMap: { [key: string]: Set<string> } = {};
      enhancedVariants.forEach(v => {
        Object.entries(v.attribute_values).forEach(([name, val]) => {
          if (!attrMap[name]) attrMap[name] = new Set();
          attrMap[name].add(val);
        });
      });

      setAttributes(Object.entries(attrMap).map(([name, valSet]) => ({
        name,
        values: Array.from(valSet)
      })));

    } catch (err) {
      console.error("Failed to fetch variants:", err);
    }
  };
  const generateVariants = () => {
    if (attributes.length === 0 || attributes.some(a => a.values.length === 0)) {
      toast.error("Please add at least one attribute with values");
      return;
    }

    const combine = (list: string[][], n = 0, result: string[][] = [], current: string[] = []): string[][] => {
      if (n === list.length) {
        result.push(current);
        return result;
      }
      for (let i = 0; i < list[n].length; i++) {
        combine(list, n + 1, result, [...current, list[n][i]]);
      }
      return result;
    };

    const attributeValues = attributes.map(a => a.values);
    const combinations = combine(attributeValues);

    const newVariants = combinations.map(combo => {
      const attrValues: { [key: string]: string } = {};
      combo.forEach((val, idx) => {
        attrValues[attributes[idx].name] = val;
      });

      const variantName = combo.join(" / ");
      const variantSku = `${formData.sku}-${combo.map(v => v.substring(0, 3).toUpperCase()).join("-")}`;

      return {
        variant_sku: variantSku,
        variant_name: variantName,
        cost_price: parseFloat(formData.costPrice),
        retail_price: parseFloat(formData.retailPrice),
        quantity: parseInt(formData.stock),
        attribute_values: attrValues
      } as ProductVariant;
    });

    setVariants(newVariants);
    toast.success(`Generated ${newVariants.length} variants`);
  };

  const [skuError, setSkuError] = useState("");
  const imgInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Validate SKU Uniqueness
  const validateSku = async (sku: string) => {
    if (!sku) {
      setSkuError("");
      return;
    }
    try {
      const results = await select<{ count: number }>(
        "SELECT COUNT(*) as count FROM products WHERE sku = ? AND product_id != ?",
        [sku, product?.product_id || 0]
      );
      if (results.length > 0 && results[0].count > 0) {
        setSkuError("This SKU is already in use");
      } else {
        setSkuError("");
      }
    } catch (err) {
      console.error("SKU validation error:", err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (skuError) {
      toast.error("Please fix SKU issues before saving");
      return;
    }
    setSubmitting(true);
    try {
      if (product) {
        // Update product
        await execute(
          `UPDATE products SET 
             product_name = ?, sku = ?, barcode = ?, description = ?, category_id = ?, brand_id = ?,
             cost_price = ?, retail_price = ?, tax_rate = ?, reorder_level = ?, status = ?,
             image_url = ?, has_warranty = ?, has_variants = ?, is_bundle = ?, updated_at = CURRENT_TIMESTAMP 
           WHERE product_id = ?`,
          [
            formData.name,
            formData.sku,
            formData.barcode || null,
            formData.description,
            formData.categoryId || null,
            formData.brandId || null,
            parseFloat(formData.costPrice),
            parseFloat(formData.retailPrice),
            parseFloat(formData.taxRate),
            parseInt(formData.reorderLevel),
            formData.status,
            formData.imageUrl || null,
            formData.hasWarranty ? 1 : 0,
            formData.hasVariants ? 1 : 0,
            formData.isBundle ? 1 : 0,
            product.product_id,
          ],
        );

        const productId = product.product_id;
        
        if (formData.hasVariants) {
          // Variants update logic (to be refined)
        } else if (formData.isBundle) {
           await execute("INSERT OR IGNORE INTO product_bundles (product_id, bundle_name) VALUES (?, ?)", [productId, formData.name]);
           const [{ bundle_id }] = await select<{ bundle_id: number }>("SELECT bundle_id FROM product_bundles WHERE product_id = ?", [productId]);
           await execute("DELETE FROM product_bundle_items WHERE bundle_id = ?", [bundle_id]);
           for (const item of bundleItems) {
              await execute("INSERT INTO product_bundle_items (bundle_id, product_id, quantity) VALUES (?, ?, ?)", [bundle_id, item.product_id, item.quantity]);
           }
        } else {
           await execute(
            "UPDATE inventory SET quantity_on_hand = ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ?",
            [parseInt(formData.stock), productId],
          );
        }
        
        toast.success("Product updated successfully");
      } else {
        // Create product
        await execute(
          `INSERT INTO products (
             product_name, sku, barcode, description, category_id, brand_id, cost_price, retail_price, tax_rate, reorder_level, status, image_url, has_warranty, has_variants, is_bundle
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            formData.name,
            formData.sku,
            formData.barcode || null,
            formData.description,
            formData.categoryId || null,
            formData.brandId || null,
            parseFloat(formData.costPrice),
            parseFloat(formData.retailPrice),
            parseFloat(formData.taxRate),
            parseInt(formData.reorderLevel),
            formData.status,
            formData.imageUrl || null,
            formData.hasWarranty ? 1 : 0,
            formData.hasVariants ? 1 : 0,
            formData.isBundle ? 1 : 0,
          ],
        );

        const [{ id: newProductId }] = await select<{ id: number }>(
          "SELECT last_insert_rowid() as id",
        );

        if (formData.hasVariants) {
           for (const variant of variants) {
              await execute("INSERT INTO product_variants (product_id, variant_sku, variant_name, cost_price, retail_price) VALUES (?, ?, ?, ?, ?)", [newProductId, variant.variant_sku, variant.variant_name, variant.cost_price, variant.retail_price]);
              const [{ id: variantId }] = await select<{ id: number }>("SELECT last_insert_rowid() as id");
              await execute("INSERT INTO inventory (store_id, product_id, variant_id, quantity_on_hand, quantity_available) VALUES (1, ?, ?, ?, ?)", [newProductId, variantId, variant.quantity, variant.quantity]);
              for (const [attrName, attrVal] of Object.entries(variant.attribute_values)) {
                 await execute("INSERT OR IGNORE INTO product_attributes (organization_id, name) VALUES (1, ?)", [attrName]);
                 const [{ attribute_id }] = await select<{ attribute_id: number }>("SELECT attribute_id FROM product_attributes WHERE name = ?", [attrName]);
                 await execute("INSERT OR IGNORE INTO product_attribute_values (attribute_id, value) VALUES (?, ?)", [attribute_id, attrVal]);
                 const [{ attribute_value_id }] = await select<{ attribute_value_id: number }>("SELECT attribute_value_id FROM product_attribute_values WHERE attribute_id = ? AND value = ?", [attribute_id, attrVal]);
                 await execute("INSERT INTO product_variant_attribute_values (variant_id, attribute_value_id) VALUES (?, ?)", [variantId, attribute_value_id]);
              }
           }
        } else if (formData.isBundle) {
           await execute("INSERT INTO product_bundles (product_id, bundle_name) VALUES (?, ?)", [newProductId, formData.name]);
           const [{ bundle_id }] = await select<{ bundle_id: number }>("SELECT last_insert_rowid() as bundle_id");
           for (const item of bundleItems) {
              await execute("INSERT INTO product_bundle_items (bundle_id, product_id, quantity) VALUES (?, ?, ?)", [bundle_id, item.product_id, item.quantity]);
           }
        } else {
          await execute(
            "INSERT INTO inventory (store_id, product_id, quantity_on_hand, quantity_available) VALUES (1, ?, ?, ?)",
            [newProductId, parseInt(formData.stock), parseInt(formData.stock)],
          );
        }
        
        toast.success("Product created successfully");
      }
      onSuccess();
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Failed to save. Check if SKU is unique.");
    } finally {
      setSubmitting(false);
    }
  };
  
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Tabs defaultValue="general" className="w-full">
        <TabsList className={`grid w-full ${formData.hasVariants || formData.isBundle ? (formData.hasVariants && formData.isBundle ? 'grid-cols-6' : 'grid-cols-5') : 'grid-cols-4'} bg-muted/50 p-1`}>
          <TabsTrigger value="general" className="text-[10px] uppercase font-black tracking-widest font-mono">
            Basic
          </TabsTrigger>
          <TabsTrigger value="image" className="text-[10px] uppercase font-black tracking-widest font-mono">
            Media
          </TabsTrigger>
          {formData.hasVariants && (
            <TabsTrigger value="variants" className="text-[10px] uppercase font-black tracking-widest font-mono">
              Variants
            </TabsTrigger>
          )}
          {formData.isBundle && (
            <TabsTrigger value="bundle" className="text-[10px] uppercase font-black tracking-widest font-mono">
              Bundle
            </TabsTrigger>
          )}
          <TabsTrigger value="pricing" className="text-[10px] uppercase font-black tracking-widest font-mono">
            Pricing
          </TabsTrigger>
          <TabsTrigger value="inventory" className="text-[10px] uppercase font-black tracking-widest font-mono">
            Stock
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-4 py-4 focus-visible:ring-0">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mr-2">
                Product Name <span className="text-destructive">*</span>
              </Label>
              <Input
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Premium T-Shirt"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mr-2">
                SKU / Barcode <span className="text-destructive">*</span>
              </Label>
              <Input
                required
                value={formData.sku}
                onChange={(e) => {
                  setFormData({ ...formData, sku: e.target.value });
                  validateSku(e.target.value);
                }}
                className={skuError ? "border-destructive focus-visible:ring-destructive" : ""}
                placeholder="e.g. TSH-001"
              />
              {skuError && <p className="text-[10px] text-destructive flex items-center mt-1 font-bold"><AlertCircle className="w-3 h-3 mr-1" /> {skuError}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Barcode (UPC/EAN)</Label>
            <Input
              value={formData.barcode}
              onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
              placeholder="e.g. 123456789012"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Description</Label>
            <Textarea
              value={formData.description}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Product details..."
              rows={3}
            />
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Checkbox
                checked={formData.hasWarranty}
                onCheckedChange={(v: boolean) => setFormData({ ...formData, hasWarranty: v })}
                id="hasWarranty"
              />
              <Label htmlFor="hasWarranty" className="text-sm">Eligible for Warranty</Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                checked={formData.hasVariants}
                onCheckedChange={(v: boolean) => setFormData({ ...formData, hasVariants: v })}
                id="hasVariants"
              />
              <Label htmlFor="hasVariants" className="text-sm font-bold text-emerald-600">Has Variants</Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                checked={formData.isBundle}
                onCheckedChange={(v: boolean) => setFormData({ ...formData, isBundle: v })}
                id="isBundle"
              />
              <Label htmlFor="isBundle" className="text-sm font-bold text-blue-600">Is Bundle</Label>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="image" className="space-y-4 py-4 focus-visible:ring-0">
          <div className="space-y-4">
            <div className="flex items-center gap-6">
              <div
                className={`w-32 h-32 rounded-2xl bg-muted/50 border-2 border-dashed flex items-center justify-center overflow-hidden shrink-0 ${
                  isDragging ? "border-emerald-500 bg-emerald-500/5" : "border-border/40"
                }`}
                onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); }}
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); }}
                onDrop={(e) => {
                  e.preventDefault(); e.stopPropagation(); setIsDragging(false);
                  const dt = e.dataTransfer;
                  const file = dt.files[0];
                  if (file && file.type.startsWith("image/")) {
                    const reader = new FileReader();
                    reader.onload = () => setFormData({ ...formData, imageUrl: String(reader.result) });
                    reader.readAsDataURL(file);
                  }
                }}
                onClick={() => imgInputRef.current?.click()}
              >
                {formData.imageUrl ? <img src={formData.imageUrl} className="w-full h-full object-cover" /> : <ImageIcon className="w-8 h-8 text-muted-foreground/30" />}
              </div>
              <div className="flex-1 space-y-4">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mr-2">Image URL</Label>
                  <Input value={formData.imageUrl} onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })} placeholder="https://example.com/image.jpg" />
                  <input ref={imgInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = () => setFormData({ ...formData, imageUrl: String(reader.result) });
                      reader.readAsDataURL(file);
                    }
                  }} />
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="variants" className="space-y-6 py-4">
          <div className="space-y-4 border p-4 rounded-lg bg-muted/20">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold uppercase tracking-wider">Attributes</h3>
              <Button type="button" variant="outline" size="sm" onClick={() => setAttributes([...attributes, { name: "", values: [] }])}>
                <Plus className="w-4 h-4 mr-2" /> Add Attribute
              </Button>
            </div>
            {attributes.map((attr, idx) => (
              <div key={idx} className="flex gap-2">
                <Input placeholder="Name" value={attr.name} onChange={e => {
                  const n = [...attributes]; n[idx].name = e.target.value; setAttributes(n);
                }} />
                <Input placeholder="Values" value={attr.values.join(", ")} onChange={e => {
                  const n = [...attributes]; n[idx].values = e.target.value.split(",").map(v => v.trim()).filter(Boolean); setAttributes(n);
                }} />
                <Button type="button" variant="ghost" size="icon" onClick={() => setAttributes(attributes.filter((_, i) => i !== idx))}>
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            ))}
            {attributes.length > 0 && <Button type="button" className="w-full" variant="secondary" onClick={generateVariants}>Generate</Button>}
          </div>
          {variants.length > 0 && (
            <div className="border rounded overflow-hidden">
              <Table>
                <TableHeader><TableRow><TableHead>Variant</TableHead><TableHead>SKU</TableHead><TableHead>Price</TableHead><TableHead>Stock</TableHead></TableRow></TableHeader>
                <TableBody>
                  {variants.map((v, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-xs font-medium">{v.variant_name}</TableCell>
                      <TableCell><Input className="h-7 text-xs font-mono" value={v.variant_sku} onChange={e => {
                        const n = [...variants]; n[idx].variant_sku = e.target.value; setVariants(n);
                      }} /></TableCell>
                      <TableCell><Input type="number" className="h-7 text-xs" value={v.retail_price} onChange={e => {
                        const n = [...variants]; n[idx].retail_price = parseFloat(e.target.value); setVariants(n);
                      }} /></TableCell>
                      <TableCell><Input type="number" className="h-7 text-xs" value={v.quantity} onChange={e => {
                        const n = [...variants]; n[idx].quantity = parseInt(e.target.value); setVariants(n);
                      }} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="bundle" className="space-y-6 py-4">
          <div className="space-y-4 border p-4 rounded-lg bg-muted/20">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold uppercase tracking-wider">Bundle Components</h3>
              <Select onValueChange={(v) => {
                const p = allProducts.find(p => p.product_id.toString() === v);
                if (p && !bundleItems.find(bi => bi.product_id === p.product_id)) {
                  setBundleItems([...bundleItems, { product_id: p.product_id, product_name: p.product_name, quantity: 1 }]);
                }
              }}>
                <SelectTrigger className="w-[200px] h-8 text-xs"><SelectValue placeholder="Add Product" /></SelectTrigger>
                <SelectContent>{allProducts.map(p => <SelectItem key={p.product_id} value={p.product_id.toString()}>{p.product_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {bundleItems.map((bi, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <span className="text-xs flex-1 font-medium">{bi.product_name}</span>
                <Input type="number" className="h-8 w-20 text-xs" value={bi.quantity} onChange={e => {
                  const n = [...bundleItems]; n[idx].quantity = parseInt(e.target.value) || 1; setBundleItems(n);
                }} />
                <Button type="button" variant="ghost" size="icon" onClick={() => setBundleItems(bundleItems.filter((_, i) => i !== idx))}>
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent
          value="pricing"
          className="space-y-4 py-4 focus-visible:ring-0"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mr-2">
                Cost Price ($)
              </Label>
              <Input
                type="number"
                step="0.01"
                value={formData.costPrice}
                onChange={(e) =>
                  setFormData({ ...formData, costPrice: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mr-2">
                Retail Price ($) <span className="text-destructive">*</span>
              </Label>
              <Input
                required
                type="number"
                step="0.01"
                value={formData.retailPrice}
                onChange={(e) =>
                  setFormData({ ...formData, retailPrice: e.target.value })
                }
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mr-2">
              Tax Rate (%)
            </Label>
            <Input
              type="number"
              step="0.1"
              value={formData.taxRate}
              onChange={(e) =>
                setFormData({ ...formData, taxRate: e.target.value })
              }
            />
          </div>
        </TabsContent>

        <TabsContent
          value="inventory"
          className="space-y-4 py-4 focus-visible:ring-0"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mr-2">
                Current Stock
              </Label>
              <Input
                type="number"
                value={formData.stock}
                onChange={(e) =>
                  setFormData({ ...formData, stock: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mr-2">
                Reorder Level
              </Label>
              <Input
                type="number"
                value={formData.reorderLevel}
                onChange={(e) =>
                  setFormData({ ...formData, reorderLevel: e.target.value })
                }
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mr-2">
              Status
            </Label>
            <Select
              value={formData.status}
              onValueChange={(v) => setFormData({ ...formData, status: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="discontinued">Discontinued</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </TabsContent>
      </Tabs>

      <DialogFooter className="pt-4 border-t border-border/40">
        <Button
          variant="outline"
          type="button"
          onClick={onSuccess}
          className="font-bold border-border/40"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={submitting}
          className="bg-emerald-600 hover:bg-emerald-700 font-bold px-8 shadow-lg shadow-emerald-500/10"
        >
          {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {product ? "Update Changes" : "Save Product"}
        </Button>
      </DialogFooter>
    </form>
  );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Search, Percent, Trash2, Edit2, Loader2, Save } from "lucide-react";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";

interface TaxRate {
    tax_id: number;
    tax_name: string;
    tax_code: string;
    rate: number;
    tax_type: string;
    is_active: number;
}

export default function TaxesSettingsPage() {
    const [taxes, setTaxes] = useState<TaxRate[]>([]);
    const [loading, setLoading] = useState(true);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // Form
    const [formData, setFormData] = useState({
        name: "",
        code: "",
        rate: "",
        type: "percentage",
        active: true
    });
    const [editingId, setEditingId] = useState<number | null>(null);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const data = await select<TaxRate>("SELECT * FROM tax_rates ORDER BY tax_name");
            setTaxes(data);
        } catch (error) {
            console.error("Failed to fetch tax rates:", error);
            toast.error("Failed to load tax rates");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleOpenDialog = (tax?: TaxRate) => {
        if (tax) {
            setEditingId(tax.tax_id);
            setFormData({
                name: tax.tax_name,
                code: tax.tax_code,
                rate: tax.rate.toString(),
                type: tax.tax_type,
                active: tax.is_active === 1
            });
        } else {
            setEditingId(null);
            setFormData({
                name: "",
                code: "",
                rate: "",
                type: "percentage",
                active: true
            });
        }
        setIsDialogOpen(true);
    };

    const handleSave = async () => {
        if (!formData.name || !formData.code || !formData.rate) {
            toast.error("Please fill in all required fields");
            return;
        }

        try {
            setIsSubmitting(true);
            if (editingId) {
                // Update
                await execute(`
                    UPDATE tax_rates 
                    SET tax_name = ?, tax_code = ?, rate = ?, tax_type = ?, is_active = ?
                    WHERE tax_id = ?
                `, [
                    formData.name,
                    formData.code.toUpperCase(),
                    parseFloat(formData.rate),
                    formData.type,
                    formData.active ? 1 : 0,
                    editingId
                ]);
                toast.success("Tax rate updated");
            } else {
                // Create
                await execute(`
                    INSERT INTO tax_rates (organization_id, tax_name, tax_code, rate, tax_type, is_active)
                    VALUES (1, ?, ?, ?, ?, ?)
                `, [
                    formData.name,
                    formData.code.toUpperCase(),
                    parseFloat(formData.rate),
                    formData.type,
                    formData.active ? 1 : 0
                ]);
                toast.success("Tax rate created");
            }
            setIsDialogOpen(false);
            fetchData();
        } catch (error) {
            console.error("Save tax failed:", error);
            toast.error("Failed to save tax rate. Code might be duplicate.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: number) => {
        if (confirm("Are you sure you want to delete this tax rate?")) {
            try {
                await execute("DELETE FROM tax_rates WHERE tax_id = ?", [id]);
                toast.success("Tax rate deleted");
                fetchData();
            } catch (error) {
                toast.error("Failed to delete tax rate");
            }
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Tax Rates</h1>
                    <p className="text-muted-foreground">Configure tax rules for sales and purchases.</p>
                </div>
                <Button onClick={() => handleOpenDialog()} className="bg-emerald-600 hover:bg-emerald-700">
                    <Plus className="w-4 h-4 mr-2" /> New Tax Rate
                </Button>
            </div>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editingId ? "Edit" : "New"} Tax Rate</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label>Tax Name</Label>
                            <Input placeholder="e.g. Sales Tax" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Code</Label>
                                <Input placeholder="e.g. VAT-20" className="uppercase" value={formData.code} onChange={e => setFormData({...formData, code: e.target.value})} />
                            </div>
                            <div className="space-y-2">
                                <Label>Rate (%)</Label>
                                <Input type="number" placeholder="0.00" value={formData.rate} onChange={e => setFormData({...formData, rate: e.target.value})} />
                            </div>
                        </div>
                        <div className="flex items-center space-x-2 pt-2">
                             <Switch checked={formData.active} onCheckedChange={c => setFormData({...formData, active: c})} />
                             <Label>Active</Label>
                        </div>
                    </div>
                     <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave} disabled={isSubmitting}>
                            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                            Save
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="border rounded-lg overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Code</TableHead>
                            <TableHead>Tax Name</TableHead>
                            <TableHead>Rate</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={6} className="h-24 text-center">
                                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                                </TableCell>
                            </TableRow>
                        ) : taxes.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                                    No tax rates configured.
                                </TableCell>
                            </TableRow>
                        ) : taxes.map(tax => (
                            <TableRow key={tax.tax_id}>
                                <TableCell className="font-mono font-medium">{tax.tax_code}</TableCell>
                                <TableCell>{tax.tax_name}</TableCell>
                                <TableCell>{tax.rate}%</TableCell>
                                <TableCell className="capitalize text-muted-foreground">{tax.tax_type}</TableCell>
                                <TableCell>
                                    <Badge variant={tax.is_active ? 'default' : 'secondary'}>
                                        {tax.is_active ? 'Active' : 'Inactive'}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right space-x-2">
                                    <Button variant="ghost" size="sm" onClick={() => handleOpenDialog(tax)}>
                                        <Edit2 className="w-4 h-4" />
                                    </Button>
                                    <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(tax.tax_id)}>
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}

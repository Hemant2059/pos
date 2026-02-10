"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, ShieldCheck, Plus, Eye, Loader2, Calendar, User, Package, History, CheckCircle2, AlertCircle } from "lucide-react";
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
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format, addMonths, isAfter } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Warranty {
  warranty_id: number;
  warranty_number: string;
  product_name: string;
  customer_name: string;
  warranty_start_date: string;
  warranty_end_date: string;
  warranty_status: string;
  claim_count: number;
}

interface WarrantyClaim {
  claim_id: number;
  claim_number: string;
  claim_type: string;
  issue_description: string;
  claim_date: string;
  claim_status: string;
  resolution_type: string;
}

export default function WarrantiesPage() {
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  
  // View Details State
  const [selectedWarranty, setSelectedWarranty] = useState<Warranty | null>(null);
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [loadingClaims, setLoadingClaims] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  // New Claim State
  const [isClaimDialogOpen, setIsClaimDialogOpen] = useState(false);
  const [claimType, setClaimType] = useState("repair");
  const [issueDescription, setIssueDescription] = useState("");
  const [isSubmittingClaim, setIsSubmittingClaim] = useState(false);

  const fetchWarranties = useCallback(async () => {
    try {
      setLoading(true);
      const data = await select<Warranty>(`
        SELECT w.warranty_id, w.warranty_number, p.product_name, 
               (c.first_name || ' ' || c.last_name) as customer_name,
               w.warranty_start_date, w.warranty_end_date, w.warranty_status, w.claim_count
        FROM warranties w
        JOIN products p ON w.product_id = p.product_id
        JOIN customers c ON w.customer_id = c.customer_id
        ORDER BY w.created_at DESC
      `);
      setWarranties(data);
    } catch (error) {
      console.error("Failed to fetch warranties:", error);
      toast.error("Failed to load warranties");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWarranties();
  }, [fetchWarranties]);

  const viewWarrantyDetails = async (warranty: Warranty) => {
    setSelectedWarranty(warranty);
    setIsDetailsOpen(true);
    try {
      setLoadingClaims(true);
      const data = await select<WarrantyClaim>(`
        SELECT claim_id, claim_number, claim_type, issue_description, claim_date, claim_status, resolution_type
        FROM warranty_claims
        WHERE warranty_id = ?
        ORDER BY claim_date DESC
      `, [warranty.warranty_id]);
      setClaims(data);
    } catch (error) {
      toast.error("Failed to load claim history");
    } finally {
      setLoadingClaims(false);
    }
  };

  const handleOpenClaimDialog = (warranty: Warranty) => {
    setSelectedWarranty(warranty);
    setIsClaimDialogOpen(true);
    setIssueDescription("");
    setClaimType("repair");
  };

  const handleSubmitClaim = async () => {
    if (!issueDescription) {
      toast.error("Please describe the issue");
      return;
    }

    try {
      setIsSubmittingClaim(true);
      const claimNumber = `CLM-${Date.now()}`;
      
      await execute(`
        INSERT INTO warranty_claims (claim_number, warranty_id, customer_id, claim_type, issue_description)
        SELECT ?, ?, customer_id, ?, ? FROM warranties WHERE warranty_id = ?
      `, [claimNumber, selectedWarranty?.warranty_id, claimType, issueDescription, selectedWarranty?.warranty_id]);

      await execute(`
        UPDATE warranties SET claim_count = claim_count + 1 WHERE warranty_id = ?
      `, [selectedWarranty?.warranty_id]);

      toast.success("Warranty claim submitted successfully");
      setIsClaimDialogOpen(false);
      fetchWarranties();
    } catch (error) {
      console.error("Failed to submit claim:", error);
      toast.error("Failed to submit claim");
    } finally {
      setIsSubmittingClaim(false);
    }
  };

  const filteredWarranties = warranties.filter((w) =>
    w.warranty_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    w.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    w.product_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Warranties & Claims</h1>
          <p className="text-muted-foreground">Manage product protections and process customer claims.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-emerald-500/10 border-emerald-500/20">
          <CardHeader className="py-4">
            <CardTitle className="text-sm font-medium text-emerald-600 flex items-center">
              <ShieldCheck className="w-4 h-4 mr-2" /> Active Warranties
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">{warranties.filter(w => w.warranty_status === 'active').length}</div>
          </CardContent>
        </Card>
        <Card className="bg-amber-500/10 border-amber-500/20">
          <CardHeader className="py-4">
            <CardTitle className="text-sm font-medium text-amber-600 flex items-center">
              <AlertCircle className="w-4 h-4 mr-2" /> Recent Claims
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-700">{warranties.reduce((sum, w) => sum + w.claim_count, 0)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search warranty, customer or product..."
            className="pl-9 bg-muted/50"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="border border-border/40 rounded-lg overflow-hidden bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Warranty #</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Claims</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  <div className="flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    <span className="ml-2">Loading warranties...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : filteredWarranties.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  No warranties found.
                </TableCell>
              </TableRow>
            ) : (
              filteredWarranties.map((w) => {
                const isExpired = isAfter(new Date(), new Date(w.warranty_end_date));
                return (
                  <TableRow key={w.warranty_id} className="group hover:bg-muted/30">
                    <TableCell className="font-mono text-xs font-medium">{w.warranty_number}</TableCell>
                    <TableCell className="font-medium text-sm">{w.product_name}</TableCell>
                    <TableCell className="text-sm">{w.customer_name}</TableCell>
                    <TableCell className={`text-xs ${isExpired ? 'text-destructive font-bold' : 'text-muted-foreground'}`}>
                      {format(new Date(w.warranty_end_date), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      <Badge variant={isExpired ? "destructive" : "outline"} className={`capitalize ${!isExpired ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : ''}`}>
                        {isExpired ? "expired" : w.warranty_status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">{w.claim_count}</Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                       <Button variant="ghost" size="sm" onClick={() => handleOpenClaimDialog(w)} disabled={isExpired}>
                         <Plus className="w-4 h-4 mr-1" /> Claim
                       </Button>
                       <Button variant="ghost" size="sm" onClick={() => viewWarrantyDetails(w)}>
                         <Eye className="w-4 h-4" />
                       </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Warranty Details & Claim History Dialog */}
      <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <ShieldCheck className="w-5 h-5 mr-2 text-emerald-500" />
              Warranty Details: {selectedWarranty?.warranty_number}
            </DialogTitle>
          </DialogHeader>
          
          <div className="grid grid-cols-2 gap-4 my-4">
            <div className="bg-muted/50 p-4 rounded-lg space-y-2">
              <div className="flex items-center text-xs text-muted-foreground font-bold tracking-wider uppercase">
                <Package className="w-3 h-3 mr-1" /> Product Information
              </div>
              <p className="font-bold">{selectedWarranty?.product_name}</p>
              <div className="flex items-center text-[10px] text-muted-foreground">
                <Calendar className="w-3 h-3 mr-1" /> Started: {selectedWarranty && format(new Date(selectedWarranty.warranty_start_date), "MMM d, yyyy")}
              </div>
            </div>
            <div className="bg-muted/50 p-4 rounded-lg space-y-2">
              <div className="flex items-center text-xs text-muted-foreground font-bold tracking-wider uppercase">
                <User className="w-3 h-3 mr-1" /> Customer
              </div>
              <p className="font-bold">{selectedWarranty?.customer_name}</p>
              <div className="flex items-center text-[10px] text-muted-foreground font-bold uppercase">
                Status: <span className="ml-1 text-emerald-500">{selectedWarranty?.warranty_status}</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
             <h3 className="text-sm font-bold flex items-center">
                <History className="w-4 h-4 mr-2" /> Claim History
             </h3>
             <ScrollArea className="h-[250px] border rounded-md">
               <Table>
                 <TableHeader className="sticky top-0 bg-card z-10">
                   <TableRow>
                     <TableHead>Claim #</TableHead>
                     <TableHead>Type</TableHead>
                     <TableHead>Status</TableHead>
                     <TableHead className="text-right">Date</TableHead>
                   </TableRow>
                 </TableHeader>
                 <TableBody>
                   {loadingClaims ? (
                     <TableRow>
                       <TableCell colSpan={4} className="h-20 text-center text-xs text-muted-foreground">
                         <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                         Loading claims...
                       </TableCell>
                     </TableRow>
                   ) : claims.length === 0 ? (
                     <TableRow>
                       <TableCell colSpan={4} className="h-24 text-center text-muted-foreground text-sm">
                         No claims found for this warranty.
                       </TableCell>
                     </TableRow>
                   ) : (
                     claims.map(claim => (
                       <TableRow key={claim.claim_id}>
                         <TableCell className="font-mono text-xs">{claim.claim_number}</TableCell>
                         <TableCell className="capitalize text-xs">{claim.claim_type}</TableCell>
                         <TableCell>
                            <Badge variant="outline" className="text-[10px] uppercase">
                               {claim.claim_status}
                            </Badge>
                         </TableCell>
                         <TableCell className="text-right text-[10px] text-muted-foreground">
                           {format(new Date(claim.claim_date), "MMM d, yyyy")}
                         </TableCell>
                       </TableRow>
                     ))
                   )}
                 </TableBody>
               </Table>
             </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>

      {/* New Claim Dialog */}
      <Dialog open={isClaimDialogOpen} onOpenChange={setIsClaimDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Submit New Claim</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="claimType">Claim Type</Label>
              <Select value={claimType} onValueChange={setClaimType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="repair">Repair</SelectItem>
                  <SelectItem value="replacement">Replacement</SelectItem>
                  <SelectItem value="refund">Refund</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="issue">Issue Description</Label>
              <Textarea
                id="issue"
                placeholder="What is the problem with the product?"
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsClaimDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmitClaim} disabled={isSubmittingClaim}>
              {isSubmittingClaim ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
              Submit Claim
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

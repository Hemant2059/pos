"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, Plus, CreditCard, History, Loader2, Filter, AlertCircle, CheckCircle2 } from "lucide-react";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

interface GiftCard {
  gift_card_id: number;
  card_number: string;
  initial_balance: number;
  current_balance: number;
  status: string;
  expiry_date: string;
  created_at: string;
}

interface GiftCardTransaction {
  transaction_id: number;
  transaction_type: string;
  amount: number;
  balance_before: number;
  balance_after: number;
  transaction_date: string;
  notes: string;
}

export default function GiftCardsPage() {
  const [cards, setCards] = useState<GiftCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCard, setSelectedCard] = useState<GiftCard | null>(null);
  const [transactions, setTransactions] = useState<GiftCardTransaction[]>([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // New Card State
  const [cardNumber, setCardNumber] = useState("");
  const [initialBalance, setInitialBalance] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const fetchCards = useCallback(async () => {
    try {
      setLoading(true);
      const data = await select<GiftCard>(`
        SELECT gift_card_id, card_number, initial_balance, current_balance, status, expiry_date, created_at
        FROM gift_cards
        ORDER BY created_at DESC
      `);
      setCards(data);
    } catch (error) {
      console.error("Failed to fetch gift cards:", error);
      toast.error("Failed to load gift cards");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCards();
  }, [fetchCards]);

  const viewTransactions = async (card: GiftCard) => {
    setSelectedCard(card);
    try {
      setLoadingTransactions(true);
      const data = await select<GiftCardTransaction>(`
        SELECT transaction_id, transaction_type, amount, balance_before, balance_after, transaction_date, notes
        FROM gift_card_transactions
        WHERE gift_card_id = ?
        ORDER BY transaction_date DESC
      `, [card.gift_card_id]);
      setTransactions(data);
    } catch (error) {
      toast.error("Failed to load transaction history");
    } finally {
      setLoadingTransactions(false);
    }
  };

  const generateCardNumber = () => {
    const chars = "0123456789";
    let result = "GC-";
    for (let i = 0; i < 12; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCardNumber(result);
  };

  const handleCreateCard = async () => {
    if (!cardNumber || !initialBalance) {
      toast.error("Please fill in all required fields");
      return;
    }

    try {
      setIsCreating(true);
      const balance = parseFloat(initialBalance);
      
      await execute(`
        INSERT INTO gift_cards (card_number, initial_balance, current_balance, expiry_date)
        VALUES (?, ?, ?, ?)
      `, [cardNumber, balance, balance, expiryDate || null]);

      toast.success("Gift card issued successfully");
      setIsDialogOpen(false);
      setCardNumber("");
      setInitialBalance("");
      setExpiryDate("");
      fetchCards();
    } catch (error) {
      console.error("Failed to issue gift card:", error);
      toast.error("Failed to issue gift card. Card number might already exist.");
    } finally {
      setIsCreating(false);
    }
  };

  const filteredCards = cards.filter((c) =>
    c.card_number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gift Cards</h1>
          <p className="text-muted-foreground">Manage and issue digital or physical gift cards.</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              Issue Gift Card
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Issue New Gift Card</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="cardNumber">Card Number</Label>
                <div className="flex gap-2">
                  <Input
                    id="cardNumber"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="GC-XXXXXXXXXXXX"
                    className="font-mono"
                  />
                  <Button variant="outline" onClick={generateCardNumber}>
                    Generate
                  </Button>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="balance">Initial Balance ($)</Label>
                <Input
                  id="balance"
                  type="number"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="expiry">Expiry Date (Optional)</Label>
                <Input
                  id="expiry"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleCreateCard} disabled={isCreating}>
                {isCreating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                Issue Card
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-emerald-500/10 border-emerald-500/20">
          <CardHeader className="py-4">
            <CardTitle className="text-sm font-medium text-emerald-600 flex items-center">
              <CreditCard className="w-4 h-4 mr-2" /> Active Cards
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{cards.filter(c => c.status === 'active').length}</div>
          </CardContent>
        </Card>
        <Card className="bg-blue-500/10 border-blue-500/20">
          <CardHeader className="py-4">
            <CardTitle className="text-sm font-medium text-blue-600 flex items-center">
              <History className="w-4 h-4 mr-2" /> Total Outstanding
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${cards.reduce((sum, c) => sum + c.current_balance, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search card number..."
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
              <TableHead>Card Number</TableHead>
              <TableHead>Balance</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Expiry</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  <div className="flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    <span className="ml-2">Loading gift cards...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : filteredCards.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  No gift cards found.
                </TableCell>
              </TableRow>
            ) : (
              filteredCards.map((card) => (
                <TableRow key={card.gift_card_id} className="group hover:bg-muted/30">
                  <TableCell className="font-mono text-sm font-medium">{card.card_number}</TableCell>
                  <TableCell className="font-bold text-emerald-600">
                    ${card.current_balance.toFixed(2)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={card.status === 'active' ? "default" : "secondary"} className="capitalize">
                      {card.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs">
                    {format(new Date(card.created_at), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs">
                    {card.expiry_date ? format(new Date(card.expiry_date), "MMM d, yyyy") : "Never"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => viewTransactions(card)}
                        >
                          <History className="w-4 h-4 mr-2" />
                          History
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-[600px]">
                        <DialogHeader>
                          <DialogTitle className="flex items-center">
                            <CreditCard className="w-5 h-5 mr-2 text-emerald-500" />
                            Card Transactions: {selectedCard?.card_number}
                          </DialogTitle>
                        </DialogHeader>
                        
                        <div className="my-4 space-y-4">
                           <div className="flex justify-between items-center bg-muted/50 p-4 rounded-lg">
                              <div>
                                 <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Current Balance</p>
                                 <p className="text-2xl font-black text-emerald-600">${selectedCard?.current_balance.toFixed(2)}</p>
                              </div>
                              <div className="text-right">
                                 <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Initial Value</p>
                                 <p className="text-lg font-bold">${selectedCard?.initial_balance.toFixed(2)}</p>
                              </div>
                           </div>

                           <ScrollArea className="h-[300px] border rounded-md">
                             <Table>
                               <TableHeader className="sticky top-0 bg-card z-10">
                                 <TableRow>
                                   <TableHead>Event</TableHead>
                                   <TableHead className="text-right">Amount</TableHead>
                                   <TableHead className="text-right">Balance</TableHead>
                                   <TableHead className="text-right">Date</TableHead>
                                 </TableRow>
                               </TableHeader>
                               <TableBody>
                                 {loadingTransactions ? (
                                   <TableRow>
                                     <TableCell colSpan={4} className="h-20 text-center">
                                       <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                                       Loading history...
                                     </TableCell>
                                   </TableRow>
                                 ) : transactions.length === 0 ? (
                                   <TableRow>
                                     <TableCell colSpan={4} className="h-20 text-center text-muted-foreground">
                                       No transactions recorded yet.
                                     </TableCell>
                                   </TableRow>
                                 ) : (
                                   transactions.map((t) => (
                                     <TableRow key={t.transaction_id}>
                                       <TableCell className="capitalize font-medium text-xs">{t.transaction_type.replace('_', ' ')}</TableCell>
                                       <TableCell className={`text-right text-xs font-bold ${t.amount < 0 ? 'text-destructive' : 'text-emerald-500'}`}>
                                         {t.amount > 0 ? '+' : ''}{t.amount.toFixed(2)}
                                       </TableCell>
                                       <TableCell className="text-right text-xs">${t.balance_after.toFixed(2)}</TableCell>
                                       <TableCell className="text-right text-[10px] text-muted-foreground">
                                         {format(new Date(t.transaction_date), "MMM d, HH:mm")}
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

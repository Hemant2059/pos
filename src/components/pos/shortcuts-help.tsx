"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Keyboard } from "lucide-react";

interface ShortcutsHelpProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentContext?: 'cart' | 'payment';
}

interface ShortcutItem {
  keys: string[];
  description: string;
  context?: 'cart' | 'payment' | 'both';
}

const shortcuts: ShortcutItem[] = [
  // Navigation & Search
  { keys: ['F1'], description: 'Focus product search', context: 'cart' },
  { keys: ['/'], description: 'Focus product search', context: 'cart' },
  { keys: ['ESC'], description: 'Clear search / Close dialogs / Back', context: 'both' },
  { keys: ['Enter'], description: 'Select highlighted product', context: 'cart' },
  
  // Cart Management
  { keys: ['F2'], description: 'Clear entire cart', context: 'cart' },
  { keys: ['Del'], description: 'Remove last cart item', context: 'cart' },
  { keys: ['+'], description: 'Increase quantity of last item', context: 'cart' },
  { keys: ['-'], description: 'Decrease quantity of last item', context: 'cart' },
  { keys: ['Alt', 'H'], description: 'Hold current cart', context: 'cart' },
  { keys: ['F3'], description: 'Hold current cart', context: 'cart' },
  { keys: ['Alt', 'R'], description: 'Resume held cart', context: 'cart' },
  { keys: ['F4'], description: 'Resume held cart', context: 'cart' },
  
  // Customer & Discounts
  { keys: ['F5'], description: 'Select customer', context: 'cart' },
  { keys: ['F6'], description: 'Apply promotion code', context: 'cart' },
  { keys: ['F7'], description: 'Apply manual discount', context: 'cart' },
  { keys: ['F8'], description: 'Apply gift card', context: 'cart' },
  
  // Payment Processing
  { keys: ['F9'], description: 'Proceed to payment', context: 'cart' },
  { keys: ['Enter'], description: 'Proceed to payment (when cart has items)', context: 'cart' },
  { keys: ['1'], description: 'Select Cash payment', context: 'payment' },
  { keys: ['2'], description: 'Select Card payment', context: 'payment' },
  { keys: ['3'], description: 'Select Mobile/UPI payment', context: 'payment' },
  { keys: ['4'], description: 'Select Gift Card payment', context: 'payment' },
  { keys: ['Ctrl', 'Enter'], description: 'Complete payment', context: 'payment' },
  
  // Utility
  { keys: ['F12'], description: 'Show this help', context: 'both' },
  { keys: ['?'], description: 'Show this help', context: 'both' },
];

function KeyBadge({ keyName }: { keyName: string }) {
  return (
    <kbd className="px-2 py-1 text-xs font-semibold text-foreground bg-muted border border-border rounded shadow-sm min-w-8 inline-flex items-center justify-center">
      {keyName}
    </kbd>
  );
}

export function ShortcutsHelpModal({ open, onOpenChange, currentContext = 'cart' }: ShortcutsHelpProps) {
  // Filter shortcuts based on current context
  const filteredShortcuts = shortcuts.filter(
    (s) => !s.context || s.context === 'both' || s.context === currentContext
  );

  // Group shortcuts by category
  const categories = {
    'Navigation & Search': filteredShortcuts.filter((s) => 
      ['F1', '/', 'ESC', 'Enter'].some(k => s.keys.includes(k))
    ),
    'Cart Management': filteredShortcuts.filter((s) => 
      ['F2', 'Del', '+', '-', 'Alt', 'F3', 'F4'].some(k => s.keys.includes(k)) && s.context === 'cart'
    ),
    'Customer & Discounts': filteredShortcuts.filter((s) => 
      ['F5', 'F6', 'F7', 'F8'].some(k => s.keys.includes(k))
    ),
    'Payment Processing': filteredShortcuts.filter((s) => 
      ['F9', '1', '2', '3', '4', 'Ctrl'].some(k => s.keys.includes(k)) || 
      (s.description.includes('payment') || s.description.includes('Payment'))
    ),
    'Utility': filteredShortcuts.filter((s) => 
      ['F12', '?'].some(k => s.keys.includes(k))
    ),
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-emerald-500" />
            Keyboard Shortcuts
            <Badge variant="outline" className="ml-2 capitalize">
              {currentContext === 'cart' ? 'Cart View' : 'Payment View'}
            </Badge>
          </DialogTitle>
        </DialogHeader>
        
        <ScrollArea className="h-[500px] pr-4">
          <div className="space-y-6">
            {Object.entries(categories).map(([category, items]) => {
              if (items.length === 0) return null;
              
              return (
                <div key={category} className="space-y-3">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                    {category}
                  </h3>
                  <div className="space-y-2">
                    {items.map((shortcut, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <span className="text-sm text-foreground">{shortcut.description}</span>
                        <div className="flex items-center gap-1">
                          {shortcut.keys.map((key, keyIdx) => (
                            <KeyBadge key={keyIdx} keyName={key} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          
          <div className="mt-6 p-4 bg-muted/30 rounded-lg border border-border/40">
            <p className="text-xs text-muted-foreground">
              💡 <strong>Tip:</strong> Shortcuts are context-aware and won't trigger while typing in input fields
              (except ESC). Press <KeyBadge keyName="F12" /> or <KeyBadge keyName="?" /> anytime to view this help.
            </p>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

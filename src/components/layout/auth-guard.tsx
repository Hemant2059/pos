"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore, UserRole } from "@/store/auth-store";
import { Loader2 } from "lucide-react";
import { LockScreen } from "@/components/layout/lock-screen";

const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: ["/", "/pos", "/inventory", "/inventory/", "/customers", "/history", "/settings", "/settings/receipt", "/attendance", "/schedule", "/staff", "/loyalty", "/pricing", "/gift-cards", "/returns", "/warranties", "/analytics", "/settings/audit", "/categories", "/account"],
  sale: ["/", "/pos", "/customers", "/attendance", "/schedule", "/loyalty", "/gift-cards", "/returns", "/warranties", "/account"],
  inventory: ["/", "/inventory", "/inventory/", "/attendance", "/schedule", "/categories", "/account"],
  cashier: ["/", "/pos", "/attendance", "/schedule", "/account"],
  accountant: ["/", "/history", "/attendance", "/schedule", "/analytics", "/account"],
};

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user, isLocked, isOnBreak } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    // Wait for Zustand to hydrate from localstorage
    const timer = setTimeout(() => {
      setIsLoaded(true);
    }, 100);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isLoaded) {
      // Public routes that don't require authentication
      const publicRoutes = ["/login", "/setup", "/dev-tools"];
      const isPublicRoute = publicRoutes.includes(pathname);
      
      // Check if first-time setup is needed
      const checkSetup = async () => {
        try {
          const { isFirstTimeSetup } = await import("@/lib/setup-check");
          const needsSetup = await isFirstTimeSetup();
          
          if (needsSetup && pathname !== "/setup") {
            router.push("/setup");
            return;
          }
          
          // Normal auth flow
          if (!isAuthenticated && !isPublicRoute) {
            router.push("/login");
          } else if (isAuthenticated && pathname === "/login") {
            router.push("/");
          } else if (isAuthenticated && user) {
            // Enforce role-based access control
            const allowedPaths = ROLE_PERMISSIONS[user.role] || ["/"];
            const isAllowed = allowedPaths.some(path => 
              pathname === path || pathname.startsWith(`${path}/`)
            );

            if (!isAllowed && pathname !== "/") {
              console.warn(`Unauthorized access attempt to ${pathname} by role ${user.role}`);
              router.push("/");
            }
          }
        } catch (error) {
          console.error("Setup check failed:", error);
          // Continue with normal auth flow if check fails
          if (!isAuthenticated && !isPublicRoute) {
            router.push("/login");
          }
        }
      };
      
      checkSetup();
    }
  }, [isAuthenticated, user, pathname, router, isLoaded]);

  if (!isLoaded || (!isAuthenticated && pathname !== "/login" && pathname !== "/setup" && pathname !== "/dev-tools")) {
    if (pathname === "/login" || pathname === "/setup" || pathname === "/dev-tools") return <>{children}</>;

    
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-background">
        <Loader2 className="w-10 h-10 animate-spin text-emerald-500 mb-4" />
        <p className="text-muted-foreground animate-pulse text-sm font-medium tracking-widest uppercase">
          Verifying Credentials
        </p>
      </div>
    );
  }

  if (isAuthenticated && (isLocked || isOnBreak)) {
    return <LockScreen />;
  }

  return <>{children}</>;
}

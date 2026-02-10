import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type UserRole = 'admin' | 'sale' | 'inventory' | 'cashier' | 'accountant';

interface User {
  user_id?: number;
  username: string;
  role: UserRole;
  employee_id?: number;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isClockedIn: boolean;
  activeShiftId: number | null;
  registerSessionId: number | null;
  isOnBreak: boolean;
  isLocked: boolean;
  login: (user: User) => void;
  logout: () => void;
  setClockInStatus: (shiftId: number) => void;
  setClockOutStatus: () => void;
  setRegisterSession: (sessionId: number | null) => void;
  setBreakStatus: (status: boolean) => void;
  setLockedStatus: (status: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isClockedIn: false,
      activeShiftId: null,
      registerSessionId: null,
      isOnBreak: false,
      isLocked: false,
      login: (user) => set({ user, isAuthenticated: true }),
      logout: () => set({ 
        user: null, 
        isAuthenticated: false, 
        isClockedIn: false, 
        activeShiftId: null,
        registerSessionId: null,
        isOnBreak: false,
        isLocked: false
      }),
      setClockInStatus: (shiftId) => set({ isClockedIn: true, activeShiftId: shiftId }),
      setClockOutStatus: () => set({ isClockedIn: false, activeShiftId: null, isOnBreak: false, isLocked: false }),
      setRegisterSession: (sessionId) => set({ registerSessionId: sessionId }),
      setBreakStatus: (status) => set({ isOnBreak: status }),
      setLockedStatus: (status) => set({ isLocked: status }),
    }),
    {
      name: 'pos-auth-storage',
      storage: {
        getItem: (name: string) => {
          const str = sessionStorage.getItem(name);
          return str ? JSON.parse(str) : null;
        },
        setItem: (name: string, value: any) => {
           sessionStorage.setItem(name, JSON.stringify(value));
        },
        removeItem: (name: string) => sessionStorage.removeItem(name),
      },
    }
  )
);

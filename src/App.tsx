import { useState, useEffect, useRef } from 'react';
import { Bond } from './types';
import { MOCK_UGANDAN_BONDS, getPortfolioSummary, formatUGX } from './utils/bondMath';
import { DashboardStats } from './components/DashboardStats';
import { BondsList } from './components/BondsList';
import { CashflowSchedule } from './components/CashflowSchedule';
import { PortfolioVisualizer } from './components/PortfolioVisualizer';
import { auth, db, googleProvider, signInWithPopup, signOut, OperationType, handleFirestoreError } from './firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, collection, onSnapshot, setDoc, deleteDoc, writeBatch, serverTimestamp, increment, query, where, getDocs } from 'firebase/firestore';
import { Layers, Calendar, Landmark, LogOut, User as UserIcon, Lock, Cloud, ArrowRight, Download, TrendingUp, BarChart3 } from 'lucide-react';
import { exportPortfolioToPDF } from './utils/pdfExport';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [bonds, setBonds] = useState<Bond[]>([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [showMobileButtons, setShowMobileButtons] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const [headerHeight, setHeaderHeight] = useState(64);
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);

  useEffect(() => {
    if (!user) return;
    const handleResize = () => {
      if (headerRef.current) {
        setHeaderHeight(headerRef.current.offsetHeight);
      }
      setIsMobile(window.innerWidth < 768);
    };
    
    handleResize();
    
    const observer = new ResizeObserver(() => {
      handleResize();
    });
    
    if (headerRef.current) {
      observer.observe(headerRef.current);
    }
    
    window.addEventListener('resize', handleResize);
    
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [user, showMobileButtons]);

  useEffect(() => {
    document.documentElement.classList.remove('dark');
    try {
      localStorage.removeItem('theme');
    } catch (e) {
      console.warn('[Storage] localStorage is disabled or restricted in this environment:', e);
    }
  }, []);
  const [activeTab, setActiveTab] = useState<'inventory' | 'schedule'>('inventory');
  const [permissionError, setPermissionError] = useState<any | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [pwaInstallMessage, setPwaInstallMessage] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPWA = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setPwaInstallMessage("PWA installation accepted!");
        } else {
          setPwaInstallMessage("PWA installation dismissed.");
        }
        setDeferredPrompt(null);
      } catch (err) {
        setPwaInstallMessage("Installation supported via browser's menu ('Add to Home screen').");
      }
    } else {
      setPwaInstallMessage("PWA installation helper: Select 'Add to Home screen' or 'Install' from your browser menu!");
    }
    // Auto clear message after 8 seconds
    setTimeout(() => setPwaInstallMessage(null), 8000);
  };
  
  // Get current date string in Uganda's timezone (Africa/Kampala) as YYYY-MM-DD
  const getUgandanDate = () => {
    try {
      const d = new Date();
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Kampala',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      return formatter.format(d);
    } catch (e) {
      const d = new Date();
      return d.toISOString().split('T')[0];
    }
  };
  const todayStr = getUgandanDate();

  // Helper to extract first and last name in uppercase
  const getProfileName = () => {
    if (!user) return '';
    if (user.displayName) {
      const parts = user.displayName.trim().split(/\s+/).filter(Boolean);
      if (parts.length >= 2) {
        return `${parts[0]} ${parts[parts.length - 1]}`.toUpperCase();
      } else if (parts[0]) {
        return parts[0].toUpperCase();
      }
    }
    if (user.email) {
      const namePart = user.email.split('@')[0];
      const parts = namePart.split(/[\._\-]/).filter(Boolean);
      if (parts.length >= 2) {
        return `${parts[0]} ${parts[1]}`.toUpperCase();
      } else if (parts[0]) {
        return parts[0].toUpperCase();
      }
    }
    return 'USER';
  };

  // Helper to extract first and last initials in uppercase
  const getProfileInitials = () => {
    if (!user) return '';
    
    // First try displayName directly if available
    if (user.displayName) {
      const parts = user.displayName.trim().split(/\s+/).filter(Boolean);
      if (parts.length >= 2) {
        return `${parts[0].charAt(0)}.${parts[parts.length - 1].charAt(0)}`.toUpperCase();
      } else if (parts[0]) {
        return `${parts[0].charAt(0)}`.toUpperCase();
      }
    }
    
    // Fallback to name from getProfileName
    const name = getProfileName();
    if (name && name !== 'USER') {
      const parts = name.trim().split(/\s+/).filter(Boolean);
      if (parts.length >= 2) {
        return `${parts[0].charAt(0)}.${parts[parts.length - 1].charAt(0)}`.toUpperCase();
      } else if (parts[0] && parts[0].length >= 2) {
        return `${parts[0].charAt(0)}.${parts[0].charAt(1)}`.toUpperCase();
      } else if (parts[0]) {
        return `${parts[0].charAt(0)}`.toUpperCase();
      }
    }
    
    return 'U.T';
  };

  // Manage Authentication state change and set up real-time listener for user-specific collections
  useEffect(() => {
    let unsubscribeBonds: (() => void) | null = null;

    // Safety timer to prevent infinite loading screen if auth check hangs
    const safetyTimer = setTimeout(() => {
      setAuthLoading(false);
    }, 2000);

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      clearTimeout(safetyTimer);
      setUser(firebaseUser);
      setPermissionError(null);
      
      if (unsubscribeBonds) {
        unsubscribeBonds();
        unsubscribeBonds = null;
      }
      
      if (firebaseUser) {
        if (!db) {
          console.error("[Firebase] Firestore 'db' instance is missing or failed to initialize!");
          setAuthLoading(false);
          return;
        }

        let rawBondsList: Bond[] = [];

        const updateState = () => {
          setBonds(rawBondsList);
        };

        // Subscribe to real-time updates from user-specific subcollection
        const bondsPath = `users/${firebaseUser.uid}/bonds`;
        const bondsQuery = collection(db, bondsPath);
        
        unsubscribeBonds = onSnapshot(
          bondsQuery,
          (snapshot) => {
            const list: Bond[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data();
              const fv = data.faceValue || 0;
              const pc = data.purchaseCost || 0;
              const calculatedPct = fv > 0 ? (pc / fv) * 100 : (data.purchasePricePercent || 0);

              const docId = docSnap.id || '';
              const isinCode = (data.isin || '').trim().toUpperCase();
              
              // Only clean up explicit legacy test IDs to avoid deleting user bonds
              const isDemoId = ['bond-1', 'bond-2', 'bond-3', 'demo-bond-1', 'demo-bond-2', 'demo-bond-3'].includes(docId);
              
              if (isDemoId) {
                // Delete the demo document silently to clean up user's physical DB
                const docToDelRef = doc(db, `users/${firebaseUser.uid}/bonds/${docId}`);
                deleteDoc(docToDelRef).catch((err) => {
                  console.error("Silent demo bond clean up error:", err);
                });
                return; // skip adding to UI list
              }

              list.push({
                id: docId,
                name: data.name || '',
                isin: data.isin || docId,
                faceValue: fv,
                couponRate: data.couponRate || 0,
                issueDate: data.issueDate || '',
                maturityDate: data.maturityDate || '',
                purchasePricePercent: calculatedPct,
                purchaseCost: pc,
                whtRate: data.whtRate !== undefined ? data.whtRate : 20,
                couponFrequency: data.couponFrequency || 2,
                tradedYield: data.tradedYield !== undefined && data.tradedYield !== null ? data.tradedYield : (data.couponRate || 0),
                broker: data.broker || '',
              });
            });
            rawBondsList = list;
            updateState();
            setAuthLoading(false);
          },
          (error) => {
            console.warn("Firestore onSnapshot error:", error);
            setAuthLoading(false);
            if (error?.code === 'unavailable' || error?.message?.includes('offline') || error?.message?.includes('Could not reach Cloud Firestore backend')) {
              console.warn("Firestore backend connection transiently unavailable, operating in offline/retry mode.");
              return;
            }
            try {
              handleFirestoreError(error, OperationType.GET, bondsPath);
            } catch (err: any) {
              try {
                setPermissionError(JSON.parse(err.message));
              } catch (e) {
                setPermissionError({ error: String(err) });
              }
            }
          }
        );
      } else {
        setBonds([]);
        setAuthLoading(false);
      }
    });

    return () => {
      clearTimeout(safetyTimer);
      unsubscribeAuth();
      if (unsubscribeBonds) {
        unsubscribeBonds();
      }
    };
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      console.error('Login process halted or failed:', e);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.error('Logout process failed:', e);
    }
  };

  const handleAddBond = async (newBond: Bond) => {
    if (!user) return;
    
    const isinCode = (newBond.isin || newBond.id).trim().toUpperCase();
    const path = `users/${user.uid}/bonds/${isinCode}`;
    
    // Check if ISIN code already exists in user's active holdings document (case-insensitive, trimmed)
    const existingBond = bonds.find(b => b.isin && b.isin.trim().toUpperCase() === isinCode);

    try {
      setPermissionError(null);
      const bondRef = doc(db, `users/${user.uid}/bonds/${isinCode}`);
      
      if (existingBond) {
        console.log(`ISIN ${isinCode} already exists. Executing setDoc with { merge: true } and computing weighted averages on document ID: ${isinCode}`);
        const newFaceValue = existingBond.faceValue + newBond.faceValue;
        const newPurchaseCost = existingBond.purchaseCost + newBond.purchaseCost;
        const newPurchasePricePercent = newFaceValue > 0 ? (newPurchaseCost / newFaceValue) * 100 : 100;
        
        // Calculate weighted averages for rates
        const existingTradedYield = existingBond.tradedYield !== undefined && existingBond.tradedYield !== null ? existingBond.tradedYield : existingBond.couponRate;
        const newTradedYield = newBond.tradedYield !== undefined && newBond.tradedYield !== null ? newBond.tradedYield : newBond.couponRate;
        
        const weightedTradedYield = newFaceValue > 0
          ? (existingTradedYield * existingBond.faceValue + newTradedYield * newBond.faceValue) / newFaceValue
          : newTradedYield;
          
        const weightedCouponRate = newFaceValue > 0
          ? (existingBond.couponRate * existingBond.faceValue + newBond.couponRate * newBond.faceValue) / newFaceValue
          : newBond.couponRate;

        await setDoc(bondRef, {
          id: isinCode,
          isin: isinCode,
          userId: user.uid,
          name: newBond.name,
          couponRate: weightedCouponRate,
          issueDate: newBond.issueDate,
          maturityDate: newBond.maturityDate,
          whtRate: newBond.whtRate,
          couponFrequency: newBond.couponFrequency,
          tradedYield: weightedTradedYield,
          faceValue: newFaceValue,
          purchaseCost: newPurchaseCost,
          purchasePricePercent: newPurchasePricePercent,
          broker: newBond.broker || existingBond.broker || '',
          updatedAt: serverTimestamp(),
        }, { merge: true });
      } else {
        console.log(`ISIN ${isinCode} does not exist. Creating fresh entry with { merge: true } on document ID: ${isinCode}`);
        await setDoc(bondRef, {
          id: isinCode,
          isin: isinCode,
          userId: user.uid,
          name: newBond.name,
          couponRate: newBond.couponRate,
          issueDate: newBond.issueDate,
          maturityDate: newBond.maturityDate,
          whtRate: newBond.whtRate,
          couponFrequency: newBond.couponFrequency,
          tradedYield: newBond.tradedYield,
          faceValue: newBond.faceValue,
          purchaseCost: newBond.purchaseCost,
          purchasePricePercent: newBond.purchasePricePercent,
          broker: newBond.broker || '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }, { merge: true });
      }
    } catch (error: any) {
      console.error("Failed to add or upsert bond:", error);
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.WRITE,
        path: path,
        authInfo: {
          userId: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          isAnonymous: user.isAnonymous,
        }
      };
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      setPermissionError(errInfo);
      throw error;
    }
  };

  const handleRemoveBond = async (id: string) => {
    if (!user) return;
    const path = `users/${user.uid}/bonds/${id}`;
    try {
      setPermissionError(null);
      const bondRef = doc(db, `users/${user.uid}/bonds/${id}`);
      await deleteDoc(bondRef);
    } catch (error: any) {
      console.error("Failed to delete bond:", error);
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.DELETE,
        path: path,
        authInfo: {
          userId: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          isAnonymous: user.isAnonymous,
        }
      };
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      setPermissionError(errInfo);
    }
  };

  const handleUpdateFaceValue = async (isinCode: string, newFaceValue: number) => {
    if (!user) return;
    const path = `users/${user.uid}/bonds/${isinCode}`;
    
    const existingBond = bonds.find(b => b.id === isinCode || (b.isin && b.isin.trim().toUpperCase() === isinCode.trim().toUpperCase()));
    if (!existingBond) return;
    
    // Recalculate purchaseCost to match the edited face value
    const purchaseCost = (newFaceValue * existingBond.purchasePricePercent) / 100;

    try {
      setPermissionError(null);
      const bondRef = doc(db, `users/${user.uid}/bonds/${isinCode}`);
      await setDoc(bondRef, {
        faceValue: newFaceValue,
        purchaseCost: purchaseCost,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    } catch (error: any) {
      console.error("Failed to update bond face value:", error);
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.WRITE,
        path: path,
        authInfo: {
          userId: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          isAnonymous: user.isAnonymous,
        }
      };
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      setPermissionError(errInfo);
    }
  };

  const handleUpdatePurchaseCost = async (isinCode: string, newPurchaseCost: number) => {
    if (!user) return;
    const path = `users/${user.uid}/bonds/${isinCode}`;
    
    const existingBond = bonds.find(b => b.id === isinCode || (b.isin && b.isin.trim().toUpperCase() === isinCode.trim().toUpperCase()));
    if (!existingBond) return;
    
    // Recalculate purchasePricePercent based on face value and new purchase cost
    const newPricePercent = existingBond.faceValue > 0 ? (newPurchaseCost / existingBond.faceValue) * 100 : 100;

    try {
      setPermissionError(null);
      const bondRef = doc(db, `users/${user.uid}/bonds/${isinCode}`);
      await setDoc(bondRef, {
        purchaseCost: newPurchaseCost,
        purchasePricePercent: newPricePercent,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    } catch (error: any) {
      console.error("Failed to update bond purchase cost:", error);
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.WRITE,
        path: path,
        authInfo: {
          userId: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          isAnonymous: user.isAnonymous,
        }
      };
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      setPermissionError(errInfo);
    }
  };

  const handleUpdateTradedYield = async (isinCode: string, newTradedYield: number) => {
    if (!user) return;
    const path = `users/${user.uid}/bonds/${isinCode}`;
    
    const existingBond = bonds.find(b => b.id === isinCode || (b.isin && b.isin.trim().toUpperCase() === isinCode.trim().toUpperCase()));
    if (!existingBond) return;
    
    try {
      setPermissionError(null);
      const bondRef = doc(db, `users/${user.uid}/bonds/${isinCode}`);
      await setDoc(bondRef, {
        tradedYield: newTradedYield,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    } catch (error: any) {
      console.error("Failed to update bond traded yield:", error);
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.WRITE,
        path: path,
        authInfo: {
          userId: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          isAnonymous: user.isAnonymous,
        }
      };
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      setPermissionError(errInfo);
    }
  };

  const handleUpdateName = async (isinCode: string, newName: string) => {
    if (!user) return;
    const path = `users/${user.uid}/bonds/${isinCode}`;
    
    const existingBond = bonds.find(b => b.id === isinCode || (b.isin && b.isin.trim().toUpperCase() === isinCode.trim().toUpperCase()));
    if (!existingBond) return;
    
    try {
      setPermissionError(null);
      const bondRef = doc(db, `users/${user.uid}/bonds/${isinCode}`);
      await setDoc(bondRef, {
        name: newName,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    } catch (error: any) {
      console.error("Failed to update bond name:", error);
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.WRITE,
        path: path,
        authInfo: {
          userId: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          isAnonymous: user.isAnonymous,
        }
      };
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      setPermissionError(errInfo);
    }
  };

  const handleUpdateBond = async (id: string, updatedFields: Partial<Bond>) => {
    if (!user) return;
    
    try {
      setPermissionError(null);
      const existingBond = bonds.find(b => b.id === id);
      if (!existingBond) return;

      const oldIsinCode = (existingBond.isin || existingBond.id).trim().toUpperCase();
      const newIsinCode = updatedFields.isin ? updatedFields.isin.trim().toUpperCase() : oldIsinCode;

      // Calculate updated purchasePricePercent if faceValue or purchaseCost changes
      let finalUpdates = { ...updatedFields };
      const faceValue = updatedFields.faceValue !== undefined ? updatedFields.faceValue : existingBond.faceValue;
      const purchaseCost = updatedFields.purchaseCost !== undefined ? updatedFields.purchaseCost : existingBond.purchaseCost;
      if (faceValue > 0) {
        finalUpdates.purchasePricePercent = (purchaseCost / faceValue) * 100;
      }

      if (newIsinCode !== oldIsinCode) {
        // Since ISIN has changed, we create a new document with the new ISIN, and delete the old document
        const newBondRef = doc(db, `users/${user.uid}/bonds/${newIsinCode}`);
        const fullNewData = {
          ...existingBond,
          ...finalUpdates,
          id: newIsinCode,
          isin: newIsinCode,
          userId: user.uid,
          updatedAt: serverTimestamp(),
        };

        await setDoc(newBondRef, fullNewData);
        
        const oldBondRef = doc(db, `users/${user.uid}/bonds/${oldIsinCode}`);
        await deleteDoc(oldBondRef);
      } else {
        // Standard in-place update
        const bondRef = doc(db, `users/${user.uid}/bonds/${oldIsinCode}`);
        await setDoc(bondRef, {
          ...finalUpdates,
          updatedAt: serverTimestamp(),
        }, { merge: true });
      }
    } catch (error: any) {
      console.error("Failed to update bond fields:", error);
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.WRITE,
        path: `users/${user.uid}/bonds/${id}`,
        authInfo: {
          userId: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          isAnonymous: user.isAnonymous,
        }
      };
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      setPermissionError(errInfo);
    }
  };



  const [selectedBroker, setSelectedBroker] = useState<string>('all');

  // Filter bonds for the Dashboard summary calculations
  const filteredBondsForSummary = selectedBroker === 'all'
    ? bonds
    : selectedBroker === 'unassigned'
      ? bonds.filter(b => !b.broker || !b.broker.trim())
      : bonds.filter(b => b.broker?.trim().toLowerCase() === selectedBroker.toLowerCase());

  // Portfolio calculations summary statistics
  const summary = getPortfolioSummary(filteredBondsForSummary, todayStr);

  // loading splash cover
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] dark:bg-slate-950 flex flex-col items-center justify-center animate-fade-in">
        <div className="text-center">
          <Landmark className="h-16 w-16 animate-bank-color shrink-0 mx-auto" />
        </div>
      </div>
    );
  }

  // unauthenticated landing layout
  if (!user) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 flex flex-col justify-between text-slate-800 dark:text-slate-100 antialiased">
        {/* Brand Bar */}
        <header className="bg-nile-blue border-b border-[#1A415C] py-4">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <Landmark className="h-6 w-6 animate-bank-color shrink-0" />
              <h1 className="text-sm font-bold tracking-wider text-white uppercase">
                UGANDA TREASURY TRACKER
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex border border-[#1A415C] rounded-sm overflow-hidden h-3 w-4.5">
                <span className="bg-black w-1/3 h-full"></span>
                <span className="bg-amber-400 w-1/3 h-full"></span>
                <span className="bg-red-600 w-1/3 h-full"></span>
              </span>
            </div>
          </div>
        </header>

        {/* Central Card Info & authentication */}
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-12 flex-1 flex flex-col justify-center gap-8">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md rounded-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 animate-fade-in">
            
            {/* Visual branding side panel */}
            <div className="md:col-span-5 bg-gradient-to-br from-nile-blue to-[#113247] p-6 sm:p-8 text-white flex flex-col justify-center items-center text-center">
               <div className="max-w-md py-4 flex flex-col items-center">
                <h2 className="text-sm sm:text-base font-bold leading-tight font-sans text-white uppercase tracking-tight text-center">
                  Institutional-grade bond portfolio tracker
                </h2>
                <Landmark className="h-10 w-10 text-refined-gold my-4 mx-auto animate-pulse" />
                <p className="text-xs text-slate-300 font-medium leading-relaxed font-sans text-center">
                  Easily monitor your bond holdings, coupon payouts, cashflows, and withholding taxes in one place.
                </p>
              </div>
            </div>

            {/* Authenticating Panel */}
            <div className="md:col-span-7 p-6 sm:p-10 flex flex-col justify-between bg-white dark:bg-slate-900">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-refined-gold" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest font-sans">Account Management Access</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-300 font-medium leading-relaxed text-justify">
                  Your portfolio holdings, cashflow schedules, and calculations are bound securely to your personal Google Account. Under our security rules, your data remains completely private, inaccessible to third parties, and visible only to you during active sessions.
                </p>
              </div>

              {/* Login CTA trigger */}
              <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <button
                  onClick={handleLogin}
                  id="btn-google-sign-in"
                  className="w-full bg-[#0E2F44] hover:bg-[#153e57] text-white font-bold text-xs uppercase tracking-widest rounded-sm p-4 transition-all flex items-center justify-center gap-3 cursor-pointer shadow-md select-none border border-[#1A415C]"
                >
                  <svg className="h-4 w-4 text-white fill-current shrink-0" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12.24 10.285V13.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.859-3.578-7.859-8s3.53-8 7.859-8c2.46 0 4.105 1.025 5.047 1.926l2.427-2.334C17.955 2.192 15.34 1 12.24 1 6.033 1 1.033 6.033 1 12.24s5.033 11.24 11.24 11.24c6.478 0 10.793-4.537 10.793-10.977 0-.74-.08-1.3-.177-1.86H12.24z"/>
                  </svg>
                  <span>Google Sign-In Account Access</span>
                  <ArrowRight className="h-3.5 w-3.5 text-refined-gold ml-1" />
                </button>



                <div className="flex justify-between items-center text-[9px] font-bold text-slate-400 font-mono uppercase tracking-widest pt-1">
                  <span>SSL encryption</span>
                </div>
              </div>

            </div>

          </div>

          {/* Premium Capabilities Showcase */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Feature 1: Real-Time Inflation Tracking */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-sm hover:border-[#B2821A]/50 transition-colors shadow-xs">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-amber-500/10 rounded border border-amber-500/20">
                  <TrendingUp className="h-5 w-5 text-refined-gold animate-pulse" />
                </div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 font-sans">
                  Real-Time Inflation Tracking
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed text-justify">
                Synchronizes automatically with the latest Ugandan domestic headline and core YoY inflation rates. Compares real yield curves dynamically against live domestic CPI vectors.
              </p>
            </div>

            {/* Feature 2: Yield to Maturity (YTM) Calculations */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-sm hover:border-[#B2821A]/50 transition-colors shadow-xs">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-blue-500/10 rounded border border-blue-500/20">
                  <BarChart3 className="h-5 w-5 text-blue-500" />
                </div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 font-sans">
                  Automated YTM Modeling
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed text-justify">
                Provides automated Yield-to-Maturity modeling on every security, mapping actual coupon rates, premium/discount purchase costs, exact tenors, and withholding tax (WHT) structures.
              </p>
            </div>

            {/* Feature 3: Forward Cashflow Calendar */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-sm hover:border-[#B2821A]/50 transition-colors shadow-xs">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-emerald-500/10 rounded border border-emerald-500/20">
                  <Calendar className="h-5 w-5 text-emerald-500" />
                </div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 font-sans">
                  Comprehensive Cashflows
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed text-justify">
                Builds granular future coupon payments and principal redemption schedules mapped systematically across calendar months and fiscal years for flawless portfolio liquidity.
              </p>
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="py-6 text-center text-[10px] text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800">
        </footer>
      </div>
    );
  }

  // authenticated application dashboard
  return (
    <div className="min-h-screen bg-[#F1F5F9] dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans antialiased pb-12 transition-colors duration-200">
      
      {/* Top Brand Header Indicator */}
      <header ref={headerRef} className="bg-nile-blue border-b border-[#1A415C] sticky top-0 z-40 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:justify-between md:items-center py-3.5 md:py-0 md:h-16 gap-3 md:gap-0">
            
            {/* Logo & Mobile Initials block */}
            <div className="flex items-center justify-between md:justify-start gap-3 w-full md:w-auto">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowMobileButtons(prev => !prev)}
                  className="focus:outline-none transition-transform active:scale-95 cursor-pointer flex items-center justify-center p-1 rounded-full hover:bg-white/5"
                  title="Toggle actions menu"
                >
                  <Landmark className="h-9 w-9 sm:h-11 sm:w-11 animate-bank-color shrink-0" />
                </button>
                <AnimatePresence initial={false}>
                  {(!isMobile || showMobileButtons) && (
                    <motion.div
                      initial={isMobile ? { opacity: 0, x: -12, width: 0 } : false}
                      animate={{ opacity: 1, x: 0, width: "auto" }}
                      exit={isMobile ? { opacity: 0, x: -12, width: 0 } : undefined}
                      transition={{ duration: 0.25, ease: "easeInOut" }}
                      className="overflow-hidden whitespace-nowrap"
                    >
                      <h1 className="text-xs sm:text-sm md:text-base font-bold tracking-tight text-white uppercase font-sans flex items-center gap-2">
                        UGANDA TREASURY <span className="text-refined-gold">TRACKER</span>
                      </h1>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              
              {/* Mobile Only Profile Initials (S.C Button) - Same size as Sign Out button */}
              <div 
                className="md:hidden flex items-center justify-center gap-1.5 px-3 h-[34px] rounded-sm border border-emerald-500/20 bg-emerald-955/15 text-emerald-400 font-mono font-black text-[10px] tracking-widest animate-pulse select-none"
                title={`Logged in as ${getProfileName()}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                <span>{getProfileInitials()}</span>
              </div>
            </div>

            {/* Authenticated user control panel */}
            <AnimatePresence initial={false}>
              {(!isMobile || showMobileButtons) && (
                <motion.div
                  initial={isMobile ? { opacity: 0, height: 0, overflow: 'hidden' } : false}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={isMobile ? { opacity: 0, height: 0, overflow: 'hidden' } : undefined}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                  className="items-center justify-between md:justify-end gap-2.5 w-full md:w-auto flex flex-row overflow-hidden"
                >
                  
                  {/* Account badge */}
                  <div className="hidden sm:flex items-center gap-2 px-2.5 h-[34px] border border-[#1A3A52] bg-[#0A2638] rounded-sm">
                    <UserIcon className="h-3 w-3 animate-name-gold-white" />
                    <span className="text-[10px] font-sans font-extrabold animate-name-gold-white tracking-wider truncate max-w-48">{getProfileName()}</span>
                    <span className="text-[8px] bg-emerald-500 text-white font-mono rounded px-1 selection:bg-transparent uppercase tracking-wider font-extrabold">Cloud</span>
                  </div>

                  {/* PDF Export trigger */}
                  <button
                    onClick={() => exportPortfolioToPDF(bonds, todayStr, user?.email || '', getProfileName())}
                    id="btn-export-pdf"
                    className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3 h-[34px] flex-1 md:flex-none md:w-auto rounded-sm border border-[#C59B27]/40 bg-[#B2821A]/10 hover:bg-[#B2821A]/35 transition-all text-refined-gold hover:text-white cursor-pointer shadow-xs select-none font-sans font-bold uppercase tracking-widest text-[9px] sm:text-[10px]"
                    title="Export Portfolio Statement as PDF"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export PDF</span>
                  </button>

                  {/* Sign Out trigger */}
                  <button
                    onClick={handleLogout}
                    id="btn-sign-out"
                    className="flex items-center justify-center px-3 h-[34px] flex-1 md:flex-none md:w-auto rounded-sm border border-red-900/40 bg-red-950/20 hover:bg-red-950/60 transition-colors text-red-100 hover:text-red-200 cursor-pointer shadow-xs select-none"
                    title="Sign Out of Session"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span className="md:hidden ml-2 font-bold uppercase tracking-widest text-[9px]">Sign Out</span>
                  </button>

                </motion.div>
              )}
            </AnimatePresence>

          </div>
        </div>
      </header>

      {/* Main Core View Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">

        {/* Permission Error Warning (Graceful degradation helper) - Hidden from rendering */}
        
        {/* Statistics Widgets Row */}
        <DashboardStats 
          summary={summary} 
          todayStr={todayStr} 
          bonds={bonds}
          selectedBroker={selectedBroker}
          onSelectedBrokerChange={setSelectedBroker}
        />

        {/* Tab Selection Area */}
        <div 
          className="flex bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border border-slate-200 dark:border-slate-800 rounded-lg p-1 sm:p-1.5 mb-6 gap-1.5 shadow-sm sticky transition-all duration-200 z-35"
          style={{ top: `${headerHeight}px` }}
        >
          <button
            id="nav-bond-inventory"
            onClick={() => {
              const isSameTab = activeTab === 'inventory';
              setActiveTab('inventory');
              setTimeout(() => {
                const elem = document.getElementById('portfolio-allocation-section');
                elem?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, isSameTab ? 10 : 250);
            }}
            className="relative flex-1 py-1.5 sm:py-2.5 text-xs font-bold uppercase tracking-wider rounded flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {activeTab === 'inventory' && (
              <motion.div
                layoutId="activeTabPill"
                className="absolute inset-0 bg-nile-blue dark:bg-refined-gold rounded-md"
                transition={{ type: 'spring', stiffness: 350, damping: 28 }}
              />
            )}
            <Layers className={`h-4 w-4 shrink-0 relative z-10 ${activeTab === 'inventory' ? 'text-refined-gold dark:text-nile-blue' : 'text-slate-400 dark:text-slate-500'}`} />
            <span className={`relative z-10 ${activeTab === 'inventory' ? 'text-white dark:text-nile-blue' : 'text-slate-500 dark:text-slate-400 hover:text-nile-blue dark:hover:text-refined-gold'}`}>Bond Inventory</span>
          </button>
          
          <button
            id="nav-cashflow-timeline"
            onClick={() => {
              const isSameTab = activeTab === 'schedule';
              setActiveTab('schedule');
              setTimeout(() => {
                const elem = document.getElementById('cashflow-density-grid');
                elem?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, isSameTab ? 10 : 250);
            }}
            className="relative flex-1 py-1.5 sm:py-2.5 text-xs font-bold uppercase tracking-wider rounded flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {activeTab === 'schedule' && (
              <motion.div
                layoutId="activeTabPill"
                className="absolute inset-0 bg-nile-blue dark:bg-refined-gold rounded-md"
                transition={{ type: 'spring', stiffness: 350, damping: 28 }}
              />
            )}
            <Calendar className={`h-4 w-4 shrink-0 relative z-10 ${activeTab === 'schedule' ? 'text-refined-gold dark:text-nile-blue' : 'text-slate-400 dark:text-slate-500'}`} />
            <span className={`relative z-10 ${activeTab === 'schedule' ? 'text-white dark:text-nile-blue' : 'text-slate-500 dark:text-slate-400 hover:text-nile-blue dark:hover:text-refined-gold'}`}>Cashflow Timeline</span>
          </button>
        </div>

        {/* Tab Panels with micro-transitions */}
        <div className="overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
            >
              {activeTab === 'inventory' ? (
                <div className="space-y-6">
                  {/* Pie Allocation & NAV Projection Visualizer (on its own horizontal line) */}
                  <PortfolioVisualizer bonds={filteredBondsForSummary} onAddBond={handleAddBond} />
                  
                  <BondsList
                    bonds={bonds}
                    onAddBond={handleAddBond}
                    onRemoveBond={handleRemoveBond}
                    onUpdateFaceValue={handleUpdateFaceValue}
                    onUpdatePurchaseCost={handleUpdatePurchaseCost}
                    onUpdateTradedYield={handleUpdateTradedYield}
                    onUpdateName={handleUpdateName}
                    onUpdateBond={handleUpdateBond}
                  />
                </div>
              ) : (
                <CashflowSchedule
                  bonds={filteredBondsForSummary}
                  todayStr={todayStr}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Decorative Brand Footer */}
      <footer className="mt-16 text-center text-xs text-gray-500 font-semibold max-w-xl mx-auto px-4">
        <p className="flex items-center justify-center gap-1 uppercase tracking-widest text-[#AF8D4E]">
          <span className="w-1.5 h-3 bg-[#C5A059]"></span>
          UGANDA TREASURY TRACKER
        </p>
        <p className="text-[10px] text-gray-600 mt-2 font-medium font-mono uppercase tracking-wider">
          Formulas conform strictly to Bank of Uganda Treasury bond calculation methodologies. Cashflow simulations represent general financial estimates only and do not constitute formal investment or financial advice.
        </p>
      </footer>
      
    </div>
  );
}

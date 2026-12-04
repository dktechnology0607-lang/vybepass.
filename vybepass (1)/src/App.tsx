import {
  Building2,
  Compass,
  LayoutDashboard,
  Lock,
  LogOut,
  QrCode,
  ShieldCheck,
  Sparkles,
  Ticket,
  User,
} from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from './api/client';
import { AdminPortalView } from './components/AdminPortalView';
import { BrandReveal3D } from './components/BrandReveal3D';
import { CollegeEcosystemView } from './components/CollegeEcosystemView';
import { CursorAura } from './components/CursorAura';
import { EventCheckoutModal } from './components/EventCheckoutModal';
import { EventDiscoveryView } from './components/EventDiscoveryView';
import { GlassSelect } from './components/GlassControls';
import { OrganizerPortalView } from './components/OrganizerPortalView';
import { PassWalletView } from './components/PassWalletView';
import { PaymentReceiptModal } from './components/PaymentReceiptModal';
import { ProfileAndAuthView } from './components/ProfileAndAuthView';
import { QrScannerView } from './components/QrScannerView';
import { SuperAdminLoginModal } from './components/SuperAdminLoginModal';
import type {
  EventCategory,
  EventView,
  GlobalRole,
  InstitutionView,
  NotificationItem,
  OrderView,
  TicketPassView,
  UserView,
} from './types';

type NavTab = 'discover' | 'passes' | 'colleges' | 'organizer' | 'scanner' | 'admin' | 'profile';

/**
 * Public workspace switcher strictly limited to Student & Organizer.
 * Super Admin access is NEVER exposed in public persona selectors.
 */
const PERSONAS: Array<{ value: 'USER' | 'ORGANIZER'; label: string }> = [
  { value: 'USER', label: 'Student' },
  { value: 'ORGANIZER', label: 'Organizer' },
];

export default function App() {
  const [showReveal, setShowReveal] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('discover');
  const [user, setUser] = useState<UserView | null>(null);
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [institutions, setInstitutions] = useState<InstitutionView[]>([]);
  const [publishedEvents, setPublishedEvents] = useState<EventView[]>([]);
  const [allEvents, setAllEvents] = useState<EventView[]>([]);
  const [passes, setPasses] = useState<TicketPassView[]>([]);
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<EventView | null>(null);
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);
  const [showSuperAdminModal, setShowSuperAdminModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAuthenticatedData = useCallback(async () => {
    try {
      const [meRes, passRes, orderRes, notifRes] = await Promise.all([
        apiRequest<{ user: UserView }>('/api/v1/auth/me'),
        apiRequest<{ passes: TicketPassView[] }>('/api/v1/passes'),
        apiRequest<{ orders: OrderView[] }>('/api/v1/orders'),
        apiRequest<{ notifications: NotificationItem[] }>('/api/v1/notifications'),
      ]);
      setUser(meRes.user);
      setPasses(passRes.passes);
      setOrders(orderRes.orders);
      setNotifications(notifRes.notifications);
    } catch {
      const session = await apiRequest<{ token: string; user: UserView }>(
        '/api/v1/auth/persona-session',
        {
          method: 'POST',
          body: JSON.stringify({ role: 'USER' }),
        },
      );
      setStoredToken(session.token);
      setUser(session.user);
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    const [catRes, instRes, pubRes, allRes] = await Promise.all([
      apiRequest<{ categories: EventCategory[] }>('/api/v1/categories'),
      apiRequest<{ institutions: InstitutionView[] }>('/api/v1/institutions'),
      apiRequest<{ events: EventView[] }>('/api/v1/events'),
      apiRequest<{ events: EventView[] }>('/api/v1/events?includeAll=true'),
    ]);
    setCategories(catRes.categories);
    setInstitutions(instRes.institutions);
    setPublishedEvents(pubRes.events);
    setAllEvents(allRes.events);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      if (!getStoredToken()) {
        const session = await apiRequest<{ token: string; user: UserView }>(
          '/api/v1/auth/persona-session',
          {
            method: 'POST',
            body: JSON.stringify({ role: 'USER' }),
          },
        );
        setStoredToken(session.token);
        setUser(session.user);
      }
      await Promise.all([loadAuthenticatedData(), loadCatalog()]);
    } finally {
      setLoading(false);
    }
  }, [loadAuthenticatedData, loadCatalog]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Support dedicated /super-admin or #super-admin route for owner access
  useEffect(() => {
    const checkRoute = () => {
      if (
        window.location.pathname.endsWith('/super-admin') ||
        window.location.hash === '#super-admin'
      ) {
        setShowReveal(false);
        setShowSuperAdminModal(true);
      }
    };
    checkRoute();
    window.addEventListener('hashchange', checkRoute);
    return () => window.removeEventListener('hashchange', checkRoute);
  }, []);

  const handleSelectTab = (tab: NavTab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchPersona = async (role: 'USER' | 'ORGANIZER') => {
    const session = await apiRequest<{ token: string; user: UserView }>(
      '/api/v1/auth/persona-session',
      {
        method: 'POST',
        body: JSON.stringify({ role }),
      },
    );
    setStoredToken(session.token);
    setUser(session.user);
    if (activeTab === 'admin') {
      setActiveTab('discover');
    }
    await Promise.all([loadAuthenticatedData(), loadCatalog()]);
  };

  const handleSignOut = async () => {
    try {
      await apiRequest('/api/v1/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors during logout
    }
    setStoredToken(null);
    await handleSwitchPersona('USER');
    setActiveTab('discover');
  };

  const handleToggleFavorite = async (eventId: string) => {
    await apiRequest(`/api/v1/events/${eventId}/favorite`, { method: 'POST' });
    await loadCatalog();
  };

  if (showReveal) {
    return <BrandReveal3D onEnter={() => setShowReveal(false)} />;
  }

  const isSuperAdmin = Boolean(user?.isSuperAdmin);

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Compass }> = [
    { id: 'discover', label: 'Discover', icon: Compass },
    { id: 'passes', label: 'My Passes', icon: Ticket },
    { id: 'colleges', label: 'Colleges', icon: Building2 },
    { id: 'organizer', label: 'Organizer', icon: LayoutDashboard },
    { id: 'scanner', label: 'QR Gate', icon: QrCode },
    ...(isSuperAdmin ? [{ id: 'admin' as const, label: 'Super Admin', icon: ShieldCheck }] : []),
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const mobileNavItems: Array<{ id: NavTab; label: string; icon: typeof Compass }> = [
    { id: 'discover', label: 'Discover', icon: Compass },
    { id: 'passes', label: 'Passes', icon: Ticket },
    { id: 'colleges', label: 'Colleges', icon: Building2 },
    isSuperAdmin
      ? { id: 'admin', label: 'Admin', icon: ShieldCheck }
      : user?.globalRole === 'ORGANIZER'
        ? { id: 'organizer', label: 'Studio', icon: LayoutDashboard }
        : { id: 'scanner', label: 'QR Gate', icon: QrCode },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const savedEvents = publishedEvents.filter((e) => e.isSaved);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen w-full overflow-x-hidden cream-canvas text-[#292323] flex flex-col lg:flex-row">
        <CursorAura />

        {/* Desktop Frosted Cream Glass Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 glass-surface !rounded-none !border-y-0 !border-l-0 justify-between p-5 z-20">
          <div className="space-y-7">
            <div className="px-3 pt-1">
              <span className="font-display text-xl font-bold tracking-tight text-[#292323]">
                VYBE<span className="text-[#B5122A]">PASS</span>
              </span>
            </div>

            <nav className="space-y-1.5" aria-label="Primary Workspace Navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all duration-180 whitespace-nowrap cursor-pointer active:scale-[0.98] ${
                      active
                        ? 'text-[#780D24] font-semibold'
                        : 'text-[#5E5252] hover:text-[#292323] hover:bg-[#FFF3E0]/60 hover:-translate-y-0.5 cherry-nav-underline'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktopNavActive"
                        transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                        className="absolute inset-0 rounded-2xl glass-control-selected"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-3">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#B5122A]' : ''}`} />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'passes' && passes.length > 0 && (
                      <span className="relative z-10 font-mono tabular-nums text-xs text-[#B5122A] font-semibold">
                        {passes.length}
                      </span>
                    )}
                    {item.id === 'profile' && unreadCount > 0 && (
                      <span className="relative z-10 font-mono tabular-nums text-xs text-[#B5122A] font-semibold">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#B5122A]/12">
            {isSuperAdmin ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full glass-control min-h-[42px] flex items-center justify-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-semibold text-[#780D24] hover:text-[#B5122A] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-[#B5122A]" />
                <span>Sign Out Super Admin</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowSuperAdminModal(true)}
                className="w-full glass-control min-h-[42px] flex items-center justify-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-semibold text-[#5E5252] hover:text-[#780D24] cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-[#B5122A]" />
                <span>Super Admin Portal</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowReveal(true)}
              className="w-full glass-control min-h-[42px] flex items-center justify-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-semibold text-[#780D24] hover:text-[#B5122A] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B5122A]" />
              <span>Replay 3D Intro</span>
            </button>

            <p className="px-3 text-[11px] font-medium text-[#5E5252]">
              Apex Technical Solutionz
            </p>
          </div>
        </aside>

        {/* Main Content Shell */}
        <div className="relative z-20 flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
          {/* Clean Single-Row Glass Header */}
          <header className="sticky top-0 z-30 h-16 glass-surface !rounded-none !border-x-0 !border-t-0 px-4 sm:px-8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="lg:hidden font-display text-lg font-bold tracking-tight text-[#292323] whitespace-nowrap">
                VYBE<span className="text-[#B5122A]">PASS</span>
              </span>
              <h2 className="hidden lg:block font-display text-base font-semibold text-[#292323] truncate">
                {navItems.find((i) => i.id === activeTab)?.label}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isSuperAdmin ? (
                <div className="flex items-center gap-2">
                  <span className="glass-control-selected px-3 py-1.5 rounded-xl text-xs font-semibold text-[#780D24] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#B5122A]" />
                    <span className="hidden sm:inline">Super Admin MFA</span>
                    <span className="sm:hidden">Owner</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    aria-label="Sign out Super Admin"
                    className="lg:hidden glass-control min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#780D24] cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  {/* Public Non-Admin Switcher (Student & Organizer Only) */}
                  <div className="hidden sm:flex items-center gap-1 p-1 rounded-2xl glass-trough">
                    {PERSONAS.map((p) => {
                      const active = user?.globalRole === p.value;
                      return (
                        <button
                          key={p.value}
                          type="button"
                          onClick={() => handleSwitchPersona(p.value)}
                          className={`relative px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] ${
                            active ? 'text-[#780D24]' : 'text-[#5E5252] hover:text-[#292323]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="personaActive"
                              transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                              className="absolute inset-0 rounded-xl glass-control-selected"
                            />
                          )}
                          <span className="relative z-10">{p.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="sm:hidden w-32">
                    <GlassSelect
                      ariaLabel="Switch workspace"
                      compact
                      value={user?.globalRole === 'ORGANIZER' ? 'ORGANIZER' : 'USER'}
                      onChange={(val) => handleSwitchPersona(val as 'USER' | 'ORGANIZER')}
                      options={PERSONAS}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowSuperAdminModal(true)}
                    aria-label="Open Super Admin Login"
                    title="Super Admin Portal"
                    className="lg:hidden glass-control min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#780D24] cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </header>

          {/* Active Viewport */}
          <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 pb-24 lg:pb-14 max-w-6xl w-full mx-auto min-w-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeTab === 'discover' && (
                  <EventDiscoveryView
                    events={publishedEvents}
                    categories={categories}
                    institutions={institutions}
                    loading={loading}
                    onSelectEvent={(ev) => setSelectedEvent(ev)}
                    onToggleFavorite={handleToggleFavorite}
                  />
                )}

                {activeTab === 'passes' && (
                  <PassWalletView
                    passes={passes}
                    orders={orders}
                    onRefresh={() => {
                      loadAuthenticatedData();
                      loadCatalog();
                    }}
                    onViewReceipt={(orderId) => setReceiptOrderId(orderId)}
                  />
                )}

                {activeTab === 'colleges' && (
                  <CollegeEcosystemView
                    institutions={institutions}
                    allEvents={allEvents}
                    user={user}
                    onRefresh={() => {
                      loadCatalog();
                      loadAuthenticatedData();
                    }}
                    onSelectEvent={(ev) => setSelectedEvent(ev)}
                  />
                )}

                {activeTab === 'organizer' && (
                  <OrganizerPortalView
                    role={(user?.globalRole || 'USER') as GlobalRole}
                    categories={categories}
                    institutions={institutions}
                    allEvents={allEvents}
                    onRefresh={() => {
                      loadCatalog();
                      loadAuthenticatedData();
                    }}
                  />
                )}

                {activeTab === 'scanner' && (
                  <QrScannerView role={(user?.globalRole || 'USER') as GlobalRole} />
                )}

                {activeTab === 'admin' && (
                  <AdminPortalView
                    user={user}
                    allEvents={allEvents}
                    onRefresh={() => {
                      loadCatalog();
                      loadAuthenticatedData();
                    }}
                    onOpenSuperAdminLogin={() => setShowSuperAdminModal(true)}
                    onViewReceipt={(orderId) => setReceiptOrderId(orderId)}
                  />
                )}

                {activeTab === 'profile' && (
                  <ProfileAndAuthView
                    user={user}
                    institutions={institutions}
                    savedEvents={savedEvents}
                    notifications={notifications}
                    onAuthChange={(nextUser) => {
                      setUser(nextUser);
                      loadAuthenticatedData();
                      loadCatalog();
                    }}
                    onSelectEvent={(ev) => setSelectedEvent(ev)}
                    onRefreshNotifications={loadAuthenticatedData}
                    onOpenSuperAdminLogin={() => setShowSuperAdminModal(true)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Mobile Frosted Liquid-Glass Bottom Navigation Bar */}
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 glass-surface !rounded-none !border-x-0 !border-b-0 grid grid-cols-5 items-center px-1"
        >
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold cursor-pointer transition-all active:scale-95 ${
                  active ? 'text-[#780D24]' : 'text-[#5E5252]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobileNavActive"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    className="absolute inset-x-1.5 inset-y-1 rounded-xl glass-control-selected"
                  />
                )}
                <Icon className={`relative z-10 w-5 h-5 ${active ? 'text-[#B5122A]' : ''}`} />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Event Details & Atomic Gateway Checkout Modal */}
        <EventCheckoutModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBookingSuccess={() => {
            loadAuthenticatedData();
            loadCatalog();
          }}
          onNavigateProfile={() => handleSelectTab('profile')}
          onViewReceipt={(orderId) => {
            setSelectedEvent(null);
            setReceiptOrderId(orderId);
          }}
        />

        {/* Payment Receipt Modal */}
        <PaymentReceiptModal
          orderId={receiptOrderId}
          onClose={() => setReceiptOrderId(null)}
        />

        {/* Exclusive Super Admin MFA Authentication Modal */}
        <SuperAdminLoginModal
          open={showSuperAdminModal}
          onClose={() => setShowSuperAdminModal(false)}
          onSuccess={(_token, nextUser) => {
            setUser(nextUser);
            setActiveTab('admin');
            loadAuthenticatedData();
            loadCatalog();
          }}
        />
      </div>
    </MotionConfig>
  );
}

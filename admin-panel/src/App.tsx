import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';

import { Icon } from './components/Icon';
import { Modal } from './components/Modal';
import { StatusBadge } from './components/StatusBadge';
import { useLiveCollection } from './hooks/use-live-collection';
import { formatCurrency, formatDate, labelCase } from './lib/format';
import { retryOrderConfirmationEmail, reviewDealer, saveProduct, setOrderStatus, setServiceStatus } from './lib/admin-actions';
import { auth, db, firebaseConfigured } from './lib/firebase';
import type { DealerApplication, DealerPrice, Order, OrderConfirmationEmail, Product, ProductCategory, ServiceBooking, StockStatus, UserProfile } from './types';
import { productCategories } from './types';

type PageKey = 'overview' | 'orders' | 'dealers' | 'products' | 'service';
const pageInfo: Record<PageKey, { title: string; description: string }> = {
  overview: { title: 'Overview', description: 'Your store performance at a glance.' },
  orders: { title: 'Orders', description: 'Review customer purchases and update fulfillment status.' },
  dealers: { title: 'Dealer applications', description: 'Review requests and manage dealer access.' },
  products: { title: 'Products', description: 'Manage the shared Califnco catalogue, pricing and stock.' },
  service: { title: 'Service desk', description: 'Track installation and product support requests.' },
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const authCheck = useRef(0);

  useEffect(() => {
    if (!auth) { setAuthLoading(false); return; }
    return onAuthStateChanged(auth, async (nextUser) => {
      const checkId = ++authCheck.current;
      setUser(nextUser);
      setIsAdmin(false);
      if (!nextUser) { setAuthLoading(false); setCheckingAdmin(false); return; }
      setAuthLoading(false);
      setCheckingAdmin(true);
      try {
        const token = await nextUser.getIdTokenResult(true);
        if (checkId === authCheck.current) setIsAdmin(token.claims.admin === true);
      } catch {
        if (checkId === authCheck.current) setIsAdmin(false);
      } finally {
        if (checkId === authCheck.current) setCheckingAdmin(false);
      }
    });
  }, []);

  if (!firebaseConfigured) return <EnvironmentRequired />;
  if (authLoading || checkingAdmin) return <FullState title="Securing your admin session" detail="Checking Firebase authentication and administrator access." loading />;
  if (!user) return <LoginPage />;
  if (!isAdmin) return <AccessDenied email={user.email ?? ''} />;
  return <AdminWorkspace user={user} />;
}

function EnvironmentRequired() {
  return <main className="login-page"><section className="login-card setup-card"><Brand /><div className="eyebrow">CONFIGURATION REQUIRED</div><h1>Connect your Firebase project</h1><p>The admin panel uses the same Firebase project as the Califnco mobile app. Add the Firebase web app values to <code>admin-panel/.env.local</code>, then restart Vite.</p><div className="env-list">{['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_STORAGE_BUCKET', 'VITE_FIREBASE_MESSAGING_SENDER_ID', 'VITE_FIREBASE_APP_ID'].map((key) => <code key={key}>{key}</code>)}</div><p className="muted">These identify your Firebase app and are public client configuration. Never place a service account key here.</p></section></main>;
}

function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!auth) return;
    setBusy(true); setError('');
    try { await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password); }
    catch (reason) { setError(reason instanceof Error ? reason.message.replace('Firebase: ', '') : 'Sign-in failed. Please try again.'); }
    finally { setBusy(false); }
  };
  return <main className="login-page"><section className="login-card"><Brand /><div className="eyebrow">ADMINISTRATOR PORTAL</div><h1>Welcome back</h1><p>Sign in with an account provisioned by a Califnco administrator.</p><form onSubmit={submit} className="login-form"><label>Email address<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>{error ? <div className="error-banner" role="alert">{error}</div> : null}<button className="primary-button full-width" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'}<Icon name="arrow" size={17} /></button></form><div className="login-foot"><span className="secure-dot" />Access is checked with a trusted Firebase admin claim.</div></section><div className="login-watermark">PURE WATER. PURE LIFE.</div></main>;
}

function AccessDenied({ email }: { email: string }) {
  return <main className="login-page"><section className="login-card denied-card"><Brand /><div className="denied-icon">!</div><h1>Administrator access required</h1><p><strong>{email}</strong> is signed in, but this account has no administrator claim.</p><p>Ask a trusted project administrator to provision access. A profile role by itself does not grant dashboard permissions.</p><button className="secondary-button full-width" onClick={() => auth && void signOut(auth)}><Icon name="logout" size={17} /> Sign out</button></section></main>;
}

function FullState({ title, detail, loading = false }: { title: string; detail: string; loading?: boolean }) {
  return <main className="full-state">{loading ? <span className="spinner" /> : null}<h2>{title}</h2><p>{detail}</p></main>;
}

function Brand() {
  return <div className="brand-lockup"><span className="brand-symbol"><Icon name="drop" size={19} /></span><span><strong>CALIFNCO</strong><small>PURE WATER. PURE LIFE.</small></span></div>;
}

function AdminWorkspace({ user }: { user: User }) {
  const [page, setPage] = useState<PageKey>('overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; kind: 'success' | 'error' } | null>(null);
  const orders = useLiveCollection<Order>('orders');
  const users = useLiveCollection<UserProfile>('users');
  const dealers = useLiveCollection<DealerApplication>('dealerApplications');
  const products = useLiveCollection<Product>('products');
  const dealerPrices = useLiveCollection<DealerPrice>('dealerPrices');
  const services = useLiveCollection<ServiceBooking>('serviceBookings');
  const loading = orders.loading || users.loading || dealers.loading || products.loading || dealerPrices.loading || services.loading;
  const allErrors = [orders.error, users.error, dealers.error, products.error, dealerPrices.error, services.error].filter(Boolean);
  const fire = async (action: () => Promise<unknown>, success: string) => {
    try { await action(); setToast({ text: success, kind: 'success' }); }
    catch (reason) { setToast({ text: reason instanceof Error ? reason.message : 'That change could not be saved.', kind: 'error' }); }
  };
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4400);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const selectPage = (next: PageKey) => { setPage(next); setMenuOpen(false); };
  const logout = async () => { if (auth) await signOut(auth); };

  return <div className="app-shell">
    {menuOpen ? <button className="mobile-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} /> : null}
    <aside className={`sidebar${menuOpen ? ' sidebar-open' : ''}`}>
      <div className="sidebar-brand"><Brand /><button className="sidebar-close" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><Icon name="close" /></button></div>
      <div className="nav-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Admin sections">{(Object.keys(pageInfo) as PageKey[]).map((key) => <button className={`nav-item${page === key ? ' nav-item-active' : ''}`} key={key} onClick={() => selectPage(key)}><Icon name={key === 'service' ? 'service' : key} /><span>{key === 'dealers' ? 'Dealers' : key === 'service' ? 'Service desk' : pageInfo[key].title}</span>{key === 'dealers' && dealers.rows.filter((item) => item.status === 'pending').length > 0 ? <span className="nav-count">{dealers.rows.filter((item) => item.status === 'pending').length}</span> : null}</button>)}</nav>
      <div className="sidebar-spacer" />
      <div className="sidebar-help"><span className="help-orb"><Icon name="drop" /></span><strong>Need a hand?</strong><span>Keep your store running smoothly.</span><a href="mailto:support@califnco.com">Contact support <Icon name="arrow" size={14} /></a></div>
      <button className="signout-button" onClick={() => void logout()}><Icon name="logout" /><span>Sign out</span></button>
      <div className="sidebar-user"><span className="avatar avatar-small">{(user.displayName || user.email || 'A')[0].toUpperCase()}</span><span className="user-lines"><strong>{user.displayName || 'Califnco Admin'}</strong><small>{user.email}</small></span><span className="admin-check" title="Verified administrator">✓</span></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="menu-button" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Icon name="menu" /></button><div className="breadcrumb"><span>Califnco</span><i>/</i><strong>{pageInfo[page].title}</strong></div><div className="topbar-right"><span className="live-indicator"><i /> Live data</span><span className="topbar-divider" /><div className="top-user"><span className="avatar">{(user.displayName || user.email || 'A')[0].toUpperCase()}</span><span><strong>{user.displayName || 'Admin'}</strong><small>Administrator</small></span></div></div></header>
      <div className="page-container"><div className="page-heading"><div><div className="eyebrow">STORE MANAGEMENT</div><h1>{pageInfo[page].title}</h1><p>{pageInfo[page].description}</p></div><div className="today-chip"><span className="today-dot" /> {new Intl.DateTimeFormat('en-IN', { dateStyle: 'full' }).format(new Date())}</div></div>
        {allErrors.length ? <div className="error-banner page-error" role="alert"><strong>Some live data could not be loaded.</strong> {allErrors[0]}</div> : null}
        {loading ? <div className="loading-inline"><span className="spinner spinner-small" /> Syncing your store data…</div> : null}
        {page === 'overview' ? <Overview orders={orders.rows} users={users.rows} dealers={dealers.rows} services={services.rows} products={products.rows} loading={loading} onNavigate={selectPage} /> : null}
        {page === 'orders' ? <OrdersPage orders={orders.rows} users={users.rows} loading={orders.loading} run={fire} onRetryEmail={(orderId) => fire(() => retryOrderConfirmationEmail(user, orderId), 'Order confirmation email sent.')} /> : null}
        {page === 'dealers' ? <DealersPage applications={dealers.rows} user={user} loading={dealers.loading} run={fire} /> : null}
        {page === 'products' ? <ProductsPage products={products.rows} dealerPrices={dealerPrices.rows} loading={products.loading} run={fire} /> : null}
        {page === 'service' ? <ServicePage services={services.rows} users={users.rows} loading={services.loading} run={fire} /> : null}
      </div>
    </main>
    {toast ? <div className={`toast toast-${toast.kind}`} role="status"><span>{toast.kind === 'success' ? '✓' : '!'}</span>{toast.text}<button aria-label="Dismiss" onClick={() => setToast(null)}>×</button></div> : null}
  </div>;
}

function Overview({ orders, users, dealers, services, products, loading, onNavigate }: { orders: Order[]; users: UserProfile[]; dealers: DealerApplication[]; services: ServiceBooking[]; products: Product[]; loading: boolean; onNavigate: (page: PageKey) => void }) {
  const pending = orders.filter((order) => order.status === 'pending').length;
  const completed = orders.filter((order) => order.status === 'delivered' || order.status === 'completed').length;
  const customers = users.filter((profile) => profile.role === 'customer').length;
  const requests = services.filter((service) => service.status === 'requested').length;
  const pendingDealers = dealers.filter((dealer) => dealer.status === 'pending').length;
  const stats = [
    { label: 'Total orders', value: orders.length, detail: `${pending} awaiting action`, icon: 'orders' as const, tone: 'blue', page: 'orders' as const },
    { label: 'Pending orders', value: pending, detail: 'Need fulfillment review', icon: 'overview' as const, tone: 'amber', page: 'orders' as const },
    { label: 'Completed orders', value: completed, detail: 'Delivered or completed', icon: 'service' as const, tone: 'green', page: 'orders' as const },
    { label: 'Total customers', value: customers, detail: 'Registered customer profiles', icon: 'dealers' as const, tone: 'violet', page: 'dealers' as const },
    { label: 'Dealer applications', value: dealers.length, detail: `${pendingDealers} waiting for review`, icon: 'dealers' as const, tone: 'blue', page: 'dealers' as const },
    { label: 'Pending service', value: requests, detail: 'Requests awaiting scheduling', icon: 'service' as const, tone: 'rose', page: 'service' as const },
  ];
  const recent = [...orders].sort((a, b) => timestamp(b.createdAt) - timestamp(a.createdAt)).slice(0, 5);
  const bars = [
    { name: 'Pending', count: pending, className: 'bar-pending' },
    { name: 'In progress', count: orders.filter((order) => ['confirmed', 'processing', 'shipped'].includes(order.status)).length, className: 'bar-progress' },
    { name: 'Completed', count: completed, className: 'bar-completed' },
    { name: 'Cancelled', count: orders.filter((order) => order.status === 'cancelled').length, className: 'bar-cancelled' },
  ];
  const max = Math.max(1, ...bars.map((bar) => bar.count));
  return <>
    <section className="welcome-banner"><div className="welcome-copy"><div className="welcome-kicker"><span /> CALIFNCO STORE OVERVIEW</div><h2>Pure commerce,<br />at a glance.</h2><p>Track orders, products and customer care from one place.</p><button className="banner-button" onClick={() => onNavigate('orders')}>Review orders <Icon name="arrow" size={16} /></button></div><div className="welcome-art"><div className="art-ring art-ring-one" /><div className="art-ring art-ring-two" /><span className="art-drop"><Icon name="drop" size={70} /></span><div className="art-badge"><strong>{loading ? '—' : orders.length}</strong><span>ORDERS</span></div></div><div className="banner-sparkle sparkle-one">✦</div><div className="banner-sparkle sparkle-two">✧</div></section>
    <section className="stat-grid">{stats.map((stat) => <button className="stat-card" key={stat.label} onClick={() => onNavigate(stat.page)}><div className={`stat-icon tone-${stat.tone}`}><Icon name={stat.icon} size={19} /></div><span className="stat-label">{stat.label}</span><strong className="stat-value">{loading ? '—' : stat.value}</strong><span className="stat-detail">{stat.detail}</span><span className="stat-arrow"><Icon name="arrow" size={16} /></span></button>)}</section>
    <div className="overview-grid"><section className="panel orders-panel"><div className="panel-heading"><div><h2>Recent orders</h2><p>Latest customer activity</p></div><button className="text-button" onClick={() => onNavigate('orders')}>View all <Icon name="arrow" size={15} /></button></div>{recent.length ? <div className="table-scroll"><table><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th></tr></thead><tbody>{recent.map((order) => <tr key={order.id}><td className="order-code">#{shortId(order.id)}</td><td>{profileName(users, order.userId)}</td><td>{formatDate(order.createdAt)}</td><td className="amount">{formatCurrency(order.total)}</td><td><StatusBadge value={order.status} /></td></tr>)}</tbody></table></div> : <EmptyState icon="orders" title="No orders yet" detail="Orders from the Califnco storefront will show up here." />}</section>
      <section className="panel insights-panel"><div className="panel-heading"><div><h2>Order overview</h2><p>Current order status mix</p></div><span className="mini-donut"><Icon name="overview" size={17} /></span></div><div className="bar-chart">{bars.map((bar) => <div className="bar-row" key={bar.name}><div className="bar-label"><span>{bar.name}</span><strong>{bar.count}</strong></div><div className="bar-track"><span className={bar.className} style={{ width: `${bar.count === 0 ? 0 : Math.max(5, (bar.count / max) * 100)}%` }} /></div></div>)}</div><div className="insight-foot"><span className="pulse-dot" /> Live from Firestore</div><div className="inventory-callout"><span className="inventory-icon"><Icon name="products" size={17} /></span><span><strong>{products.length} products</strong><small>in your active catalogue</small></span><button onClick={() => onNavigate('products')} aria-label="Manage products"><Icon name="arrow" size={17} /></button></div></section></div>
  </>;
}

function OrdersPage({ orders, users, loading, run, onRetryEmail }: { orders: Order[]; users: UserProfile[]; loading: boolean; run: (action: () => Promise<unknown>, success: string) => Promise<void>; onRetryEmail: (orderId: string) => Promise<void> }) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Order | null>(null);
  const filtered = useMemo(() => orders.filter((order) => `${order.id} ${order.userId} ${profileName(users, order.userId)}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => timestamp(b.createdAt) - timestamp(a.createdAt)), [orders, users, search]);
  return <><section className="panel data-panel"><div className="panel-heading panel-heading-wrap"><div><h2>All orders <span className="count-chip">{orders.length}</span></h2><p>Orders are synchronized live from the customer app.</p></div><SearchBox value={search} onChange={setSearch} placeholder="Search order or customer" /></div>{loading ? <PanelLoading /> : filtered.length ? <div className="table-scroll"><table><thead><tr><th>ORDER ID</th><th>CUSTOMER</th><th>ITEMS</th><th>DATE</th><th>TOTAL</th><th>PAYMENT</th><th>STATUS</th><th /></tr></thead><tbody>{filtered.map((order) => <tr key={order.id}><td className="order-code">#{shortId(order.id)}</td><td><span className="table-primary">{profileName(users, order.userId)}</span><small className="table-secondary">{order.userId.slice(0, 9)}…</small></td><td>{order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0} items</td><td>{formatDate(order.createdAt)}</td><td className="amount">{formatCurrency(order.total)}</td><td><StatusBadge value={order.paymentStatus || 'pending'} /></td><td><select className="status-select" aria-label={`Update order ${shortId(order.id)} status`} value={order.status} onChange={(event) => void run(() => setOrderStatus(order.id, event.target.value), 'Order status updated.')}><OrderStatusOptions paymentStatus={order.paymentStatus} /></select></td><td><button className="small-action" onClick={() => setSelected(order)}>Details</button></td></tr>)}</tbody></table></div> : <EmptyState icon="orders" title={search ? 'No matching orders' : 'No orders yet'} detail={search ? 'Try another order ID or customer name.' : 'When a customer places an order in the mobile app, it will appear here automatically.'} />}</section>
  {selected ? <OrderDetails order={selected} users={users} onRetryEmail={onRetryEmail} onClose={() => setSelected(null)} /> : null}</>;
}

function OrderDetails({ order, users, onRetryEmail, onClose }: { order: Order; users: UserProfile[]; onRetryEmail: (orderId: string) => Promise<void>; onClose: () => void }) {
  const [retryingEmail, setRetryingEmail] = useState(false);
  const [orderEmail, setOrderEmail] = useState<OrderConfirmationEmail | null>(null);
  const [emailStatusLoading, setEmailStatusLoading] = useState(true);
  const [emailStatusError, setEmailStatusError] = useState('');
  const customer = users.find((profile) => profile.id === order.userId);
  useEffect(() => {
    setEmailStatusLoading(true);
    if (!db) {
      setEmailStatusError('Could not load confirmation email status.');
      setEmailStatusLoading(false);
      return;
    }
    setOrderEmail(null);
    setEmailStatusError('');
    return onSnapshot(doc(db, 'orderConfirmationEmails', order.id), (snapshot) => {
      setOrderEmail(snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } as OrderConfirmationEmail : null);
      setEmailStatusError('');
      setEmailStatusLoading(false);
    }, () => {
      setOrderEmail(null);
      setEmailStatusError('Could not load confirmation email status. Check the Firestore read permission and try again.');
      setEmailStatusLoading(false);
    });
  }, [order.id]);
  const retryEmail = async () => {
    setRetryingEmail(true);
    try { await onRetryEmail(order.id); }
    finally { setRetryingEmail(false); }
  };
  const canRetryEmail = orderEmail?.status === 'failed' && orderEmail.manualRetryUsed !== true;
  return <Modal title={`Order #${shortId(order.id)}`} onClose={onClose} wide><div className="detail-grid"><div className="detail-section"><h3>Customer</h3><div className="detail-line"><span>Name</span><strong>{customer?.displayName || order.deliveryAddress?.name || 'Customer'}</strong></div><div className="detail-line"><span>Email</span><strong>{customer?.email || 'Not on profile'}</strong></div><div className="detail-line"><span>Account ID</span><strong className="mono-text">{order.userId}</strong></div></div><div className="detail-section"><h3>Delivery</h3><div className="detail-line"><span>Recipient</span><strong>{order.deliveryAddress?.name || '—'}</strong></div><div className="detail-line"><span>Phone</span><strong>{order.deliveryAddress?.phone || '—'}</strong></div><p className="address-copy">{order.deliveryAddress ? `${order.deliveryAddress.line}, ${order.deliveryAddress.city} ${order.deliveryAddress.postalCode}` : 'No delivery details on this order.'}</p></div></div><div className="detail-section item-section"><h3>Products</h3>{order.items?.length ? order.items.map((item, index) => <div className="order-line" key={`${item.productId}-${index}`}><span className="line-number">{String(index + 1).padStart(2, '0')}</span><span className="line-product"><strong>{item.name}</strong><small>{item.brand} · Qty {item.quantity}</small></span><span className="line-unit">{formatCurrency(item.unitPrice)} each</span><strong className="line-total">{formatCurrency(item.unitPrice * item.quantity)}</strong></div>) : <p className="muted">No item detail in this order record.</p>}</div><div className="order-total-box"><div><span>Subtotal</span><strong>{formatCurrency(order.subtotal)}</strong></div><div><span>Payment</span><StatusBadge value={order.paymentStatus || 'pending'} /></div><div className="grand-total"><span>Order total</span><strong>{formatCurrency(order.total)}</strong></div></div>{emailStatusLoading ? <p className="muted">Checking confirmation email status…</p> : null}{emailStatusError ? <p className="error-banner" role="alert">{emailStatusError}</p> : null}{!emailStatusLoading && !emailStatusError && !orderEmail ? <p className="muted">No confirmation email record exists for this order.</p> : null}{canRetryEmail ? <div className="detail-section"><div className="detail-line"><span>Confirmation email</span><StatusBadge value={orderEmail.status} /></div><button className="small-action" disabled={retryingEmail} onClick={() => void retryEmail()}>{retryingEmail ? 'Retrying email…' : 'Retry Confirmation Email'}</button></div> : null}</Modal>;
}

function OrderStatusOptions({ paymentStatus }: { paymentStatus: string }) {
  return <>{(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'completed', 'cancelled'] as const).map((status) => <option key={status} value={status} disabled={paymentStatus !== 'paid' && !['pending', 'cancelled'].includes(status)}>{labelCase(status)}{paymentStatus !== 'paid' && !['pending', 'cancelled'].includes(status) ? ' · payment required' : ''}</option>)}</>;
}

function DealersPage({ applications, user, loading, run }: { applications: DealerApplication[]; user: User; loading: boolean; run: (action: () => Promise<unknown>, success: string) => Promise<void> }) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<DealerApplication | null>(null);
  const rows = useMemo(() => applications.filter((item) => `${item.displayName} ${item.email} ${item.uid}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => (a.status === 'pending' ? -1 : 1) - (b.status === 'pending' ? -1 : 1) || timestamp(b.createdAt) - timestamp(a.createdAt)), [applications, search]);
  const decide = (item: DealerApplication, status: 'approved' | 'rejected') => run(() => reviewDealer(item.uid, status, user.uid), `Dealer application ${status}.`);
  return <><section className="panel data-panel"><div className="panel-heading panel-heading-wrap"><div><h2>Dealer applications <span className="count-chip">{applications.filter((item) => item.status === 'pending').length} pending</span></h2><p>Approvals update the dealer profile and access status together.</p></div><SearchBox value={search} onChange={setSearch} placeholder="Search name, email or ID" /></div>{loading ? <PanelLoading /> : rows.length ? <div className="table-scroll"><table><thead><tr><th>APPLICANT</th><th>EMAIL</th><th>REQUESTED</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><div className="person-cell"><span className="avatar avatar-table">{(item.displayName || 'D')[0].toUpperCase()}</span><span className="table-primary">{item.displayName || 'Dealer applicant'}</span></div></td><td>{item.email}</td><td>{formatDate(item.createdAt)}</td><td><StatusBadge value={item.status} /></td><td><div className="row-actions"><button className="small-action" onClick={() => setSelected(item)}>Review</button>{item.status === 'pending' ? <><button className="approve-button" onClick={() => void decide(item, 'approved')}>Approve</button><button className="reject-button" onClick={() => void decide(item, 'rejected')}>Reject</button></> : null}</div></td></tr>)}</tbody></table></div> : <EmptyState icon="dealers" title={search ? 'No matching applications' : 'No dealer applications'} detail={search ? 'Try a different search.' : 'Dealer signup requests from the storefront will appear here.'} />}</section>
  {selected ? <Modal title="Dealer application" onClose={() => setSelected(null)}><div className="applicant-card"><span className="avatar avatar-large">{(selected.displayName || 'D')[0].toUpperCase()}</span><div><h3>{selected.displayName || 'Dealer applicant'}</h3><p>{selected.email}</p></div></div><div className="detail-section"><div className="detail-line"><span>Application ID</span><strong className="mono-text">{selected.uid}</strong></div><div className="detail-line"><span>Applied</span><strong>{formatDate(selected.createdAt)}</strong></div><div className="detail-line"><span>Application status</span><StatusBadge value={selected.status} /></div><p className="muted">Approving stores dealer status in both <code>dealerApplications</code> and <code>users</code> in one Firestore batch. Dealer prices remain in the protected <code>dealerPrices</code> collection.</p></div>{selected.status === 'pending' ? <div className="modal-actions"><button className="reject-button" onClick={() => { void decide(selected, 'rejected'); setSelected(null); }}>Reject</button><button className="primary-button" onClick={() => { void decide(selected, 'approved'); setSelected(null); }}>Approve dealer</button></div> : null}</Modal> : null}</>;
}

function ProductsPage({ products, dealerPrices, loading, run }: { products: Product[]; dealerPrices: DealerPrice[]; loading: boolean; run: (action: () => Promise<unknown>, success: string) => Promise<void> }) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Product | null | undefined>(undefined);
  const dealerPriceById = useMemo(() => new Map(dealerPrices.map((entry) => [entry.id, entry.price])), [dealerPrices]);
  const rows = useMemo(() => products.filter((item) => `${item.name} ${item.brand} ${item.category}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)), [products, search]);
  const save = async (product: Product, dealerPrice: number | null, isNew: boolean) => {
    await saveProduct(product, dealerPrice, isNew);
    setSelected(undefined);
    void run(async () => undefined, isNew ? 'Product added to the catalogue.' : 'Product changes saved.');
  };
  return <><section className="panel data-panel"><div className="panel-heading panel-heading-wrap"><div><h2>Product catalogue <span className="count-chip">{products.length}</span></h2><p>Retail fields sync to the mobile catalogue. Dealer pricing is stored separately.</p></div><div className="toolbar-actions"><SearchBox value={search} onChange={setSearch} placeholder="Search products" /><button className="primary-button" onClick={() => setSelected(null)}>＋ Add product</button></div></div>{loading ? <PanelLoading /> : rows.length ? <div className="table-scroll"><table><thead><tr><th>PRODUCT</th><th>CATEGORY</th><th>RETAIL PRICE</th><th>DEALER PRICE</th><th>STOCK</th><th /></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><div className="product-cell"><ProductThumb product={item} /><span><strong className="table-primary">{item.name}</strong><small className="table-secondary">{item.brand} · {item.id}</small></span></div></td><td>{item.category}</td><td className="amount">{formatCurrency(item.price)}</td><td>{dealerPriceById.has(item.id) ? formatCurrency(dealerPriceById.get(item.id)) : <span className="muted">Not set</span>}</td><td><StatusBadge value={item.stockStatus} /></td><td><button className="small-action" onClick={() => setSelected(item)}>Edit</button></td></tr>)}</tbody></table></div> : <EmptyState icon="products" title={search ? 'No products found' : 'No products in Firestore'} detail={search ? 'Try a different product name or brand.' : 'Seed the shared catalogue from mobile-app/functions/src/catalog.json, or add the first product here.'} />}</section>
  {selected !== undefined ? <ProductForm product={selected} dealerPrice={selected ? dealerPriceById.get(selected.id) ?? null : null} existingIds={products.map((item) => item.id)} onClose={() => setSelected(undefined)} onSave={save} /> : null}</>;
}

function ProductForm({ product, dealerPrice, existingIds, onClose, onSave }: { product: Product | null; dealerPrice: number | null; existingIds: string[]; onClose: () => void; onSave: (product: Product, dealerPrice: number | null, isNew: boolean) => Promise<void> }) {
  const [name, setName] = useState(product?.name ?? '');
  const [brand, setBrand] = useState(product?.brand ?? '');
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? productCategories[0]);
  const [price, setPrice] = useState(product ? String(product.price) : '');
  const [dealerValue, setDealerValue] = useState(dealerPrice === null ? '' : String(dealerPrice));
  const [detail, setDetail] = useState(product?.detail ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [stockStatus, setStockStatus] = useState<StockStatus>(product?.stockStatus ?? 'check-availability');
  const [specifications, setSpecifications] = useState(JSON.stringify(product?.specifications ?? {}, null, 2));
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? '');
  const [sourceUrl, setSourceUrl] = useState(product?.sourceUrl ?? '');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setFormError('');
    const cleanName = name.trim(); const cleanBrand = brand.trim(); const retail = Number(price);
    const dealer = dealerValue.trim() ? Number(dealerValue) : null;
    let parsedSpecs: Record<string, string>;
    try { const parsed: unknown = JSON.parse(specifications); if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || Object.values(parsed).some((value) => typeof value !== 'string')) throw new Error(); parsedSpecs = parsed as Record<string, string>; }
    catch { setFormError('Specifications must be a JSON object with string values.'); return; }
    const id = product?.id ?? `${cleanBrand}-${cleanName}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!product && existingIds.includes(id)) { setFormError(`A product with ID “${id}” already exists. Edit it instead.`); return; }
    if (dealer !== null && (!Number.isFinite(dealer) || dealer <= 0 || dealer >= retail)) { setFormError('Dealer price must be positive and lower than the retail price.'); return; }
    const next: Product = {
      id, name: cleanName, brand: cleanBrand, category, price: retail, detail: detail.trim(), description: description.trim(),
      dealerPrice: null, rating: product?.rating ?? null, ratingCount: product?.ratingCount ?? 0, stockStatus,
      specifications: parsedSpecs, imageUrl: imageUrl.trim() || null, sourceUrl: sourceUrl.trim(),
    };
    setSaving(true);
    try { await onSave(next, dealer, !product); onClose(); }
    catch (reason) { setFormError(reason instanceof Error ? reason.message : 'The product could not be saved.'); }
    finally { setSaving(false); }
  };

  return <Modal title={product ? 'Edit product' : 'Add a product'} onClose={onClose} wide><form className="product-form" onSubmit={submit}>
    {!product ? <div className="form-note">A unique product ID is generated from the brand and product name. A matching ID cannot overwrite an existing item.</div> : <div className="form-note">Product ID: <code>{product.id}</code></div>}
    <div className="form-grid"><FormField label="Product name"><input value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} /></FormField><FormField label="Brand"><input value={brand} onChange={(event) => setBrand(event.target.value)} required maxLength={70} /></FormField><FormField label="Category"><select value={category} onChange={(event) => setCategory(event.target.value as ProductCategory)}>{productCategories.map((item) => <option key={item}>{item}</option>)}</select></FormField><FormField label="Retail price (₹)"><input type="number" min="1" step="1" value={price} onChange={(event) => setPrice(event.target.value)} required /></FormField><FormField label="Dealer price (₹) · optional"><input type="number" min="1" step="1" value={dealerValue} onChange={(event) => setDealerValue(event.target.value)} placeholder="Leave blank to remove" /></FormField><FormField label="Stock status"><select value={stockStatus} onChange={(event) => setStockStatus(event.target.value as StockStatus)}><option value="in-stock">In stock</option><option value="out-of-stock">Out of stock</option><option value="check-availability">Check availability</option></select></FormField><FormField label="Short detail"><input value={detail} onChange={(event) => setDetail(event.target.value)} required maxLength={180} /></FormField><FormField label="Image URL · optional"><input type="url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://" /></FormField><FormField label="Product source URL"><input type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} required placeholder="https://" /></FormField><FormField label="Specifications · JSON" wide><textarea rows={5} value={specifications} onChange={(event) => setSpecifications(event.target.value)} spellCheck={false} /></FormField><FormField label="Description" wide><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} required /></FormField></div>
    {formError ? <div className="error-banner" role="alert">{formError}</div> : null}<div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Saving…' : product ? 'Save changes' : 'Add product'}</button></div>
  </form></Modal>;
}

function ServicePage({ services, users, loading, run }: { services: ServiceBooking[]; users: UserProfile[]; loading: boolean; run: (action: () => Promise<unknown>, success: string) => Promise<void> }) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ServiceBooking | null>(null);
  const rows = useMemo(() => services.filter((item) => `${item.issue} ${item.product} ${item.phone} ${profileName(users, item.userId)}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => (a.status === 'requested' ? -1 : 0) - (b.status === 'requested' ? -1 : 0) || timestamp(b.createdAt) - timestamp(a.createdAt)), [services, users, search]);
  return <><section className="panel data-panel"><div className="panel-heading panel-heading-wrap"><div><h2>Service requests <span className="count-chip">{services.filter((item) => item.status === 'requested').length} new</span></h2><p>Requests from the mobile service booking form.</p></div><SearchBox value={search} onChange={setSearch} placeholder="Search issue, customer or phone" /></div>{loading ? <PanelLoading /> : rows.length ? <div className="table-scroll"><table><thead><tr><th>CUSTOMER</th><th>PRODUCT</th><th>ISSUE</th><th>PHONE</th><th>REQUESTED</th><th>STATUS</th><th>DETAILS</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><span className="table-primary">{profileName(users, item.userId)}</span><small className="table-secondary">{item.userId.slice(0, 9)}…</small></td><td>{item.product || '—'}</td><td className="issue-cell">{item.issue}</td><td>{item.phone}</td><td>{formatDate(item.createdAt)}</td><td><select className="status-select" value={item.status} aria-label={`Update service request status`} onChange={(event) => void run(() => setServiceStatus(item.id, event.target.value), 'Service request updated.')}><ServiceStatusOptions /></select></td><td><button className="small-action" onClick={() => setSelected(item)}>View</button></td></tr>)}</tbody></table></div> : <EmptyState icon="service" title={search ? 'No matching requests' : 'No service requests'} detail={search ? 'Try a different search.' : 'Customer installation and support requests will appear here.'} />}</section>
  {selected ? <Modal title="Service request" onClose={() => setSelected(null)}><div className="detail-section"><div className="detail-line"><span>Customer</span><strong>{profileName(users, selected.userId)}</strong></div><div className="detail-line"><span>Email</span><strong>{users.find((item) => item.id === selected.userId)?.email || 'Not on profile'}</strong></div><div className="detail-line"><span>Phone</span><strong>{selected.phone}</strong></div><div className="detail-line"><span>Product model</span><strong>{selected.product || 'Not specified'}</strong></div><div className="detail-line"><span>Request status</span><StatusBadge value={selected.status} /></div><div className="detail-line"><span>Received</span><strong>{formatDate(selected.createdAt)}</strong></div><div className="issue-note"><span>Service address</span><p>{selected.address}</p></div><div className="issue-note"><span>Issue description</span><p>{selected.issue}</p></div></div></Modal> : null}</>;
}

function ServiceStatusOptions() {
  return <>{(['requested', 'scheduled', 'in-progress', 'completed', 'cancelled'] as const).map((status) => <option value={status} key={status}>{labelCase(status)}</option>)}</>;
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="search-box"><Icon name="search" size={17} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder} />{value ? <button aria-label="Clear search" onClick={() => onChange('')}>×</button> : null}</label>;
}

function EmptyState({ icon, title, detail }: { icon: 'orders' | 'dealers' | 'products' | 'service'; title: string; detail: string }) {
  return <div className="empty-state"><span className="empty-icon"><Icon name={icon} size={24} /></span><h3>{title}</h3><p>{detail}</p></div>;
}

function PanelLoading() {
  return <div className="panel-loading"><span className="spinner spinner-small" /> Loading records…</div>;
}

function FormField({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={`form-field${wide ? ' form-field-wide' : ''}`}><span>{label}</span>{children}</label>;
}

function ProductThumb({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false);
  return <span className="product-thumb">{product.imageUrl && !failed ? <img src={product.imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} /> : <Icon name="drop" size={19} />}</span>;
}

function profileName(profiles: UserProfile[], uid: string) {
  return profiles.find((profile) => profile.id === uid)?.displayName || 'Customer';
}

function shortId(id: string) {
  return id.slice(0, 8).toUpperCase();
}

function timestamp(value?: { toDate?: () => Date }) {
  return value?.toDate?.().getTime() ?? 0;
}

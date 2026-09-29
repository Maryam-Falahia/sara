import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ClerkProvider, SignIn, SignUp, useClerk, useUser } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, CircleAlert, CircleCheck, Clock3,
  CreditCard, Heart, Leaf, LockKeyhole, LogIn, Mail, MapPin, Menu, MessageCircle,
  Minus, Package, Plus, Search, Send, ShoppingBag, SlidersHorizontal, Sparkles,
  Star, Stethoscope, Truck, UserRound, X, Languages, ShieldCheck, ClipboardList,
} from 'lucide-react';
import {
  useHealthCheck, useListProducts, useListRecipes, useGetRecipe, useGetProfile,
  useUpdateProfile, useListConsultationSlots, useCreateInquiry, useListMyBookings,
  useBookConsultation, useListBookingMessages, useSendBookingMessage, useListMyOrders,
  useCreateOrder, useGetAdminDashboard, useCreateProduct, useUpdateProduct,
  useListAdminOrders, useUpdateOrderStatus, getGetProfileQueryKey,
  getListConsultationSlotsQueryKey, getListMyBookingsQueryKey,
  getListBookingMessagesQueryKey, getListMyOrdersQueryKey, getListProductsQueryKey,
  getGetAdminDashboardQueryKey, getListAdminOrdersQueryKey, getListRecipesQueryKey,
  getGetRecipeQueryKey,
} from '@workspace/api-client-react';
import type { Product, Recipe, ConsultationSlot, Order } from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import NotFound from '@/pages/not-found';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import brandLogo from '@assets/image_1790704888487.png';
import { Link, Route, Router as WouterRouter, Switch, useLocation, useParams } from 'wouter';

const queryClient = new QueryClient();
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
if (!clerkPubKey) throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY');
const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
    socialButtonsPlacement: 'top' as const,
    socialButtonsVariant: 'blockButton' as const,
  },
  variables: {
    colorPrimary: '#c85e77',
    colorForeground: '#3f3039',
    colorMutedForeground: '#81717a',
    colorBackground: '#fffdfa',
    colorInput: '#f6efeb',
    colorInputForeground: '#3f3039',
    colorDanger: '#b94242',
    colorNeutral: '#d8cbc4',
    fontFamily: "'DM Sans', sans-serif",
    borderRadius: '1rem',
  },
  elements: {
    rootBox: { width: '100%', display: 'flex', justifyContent: 'center' },
    cardBox: { width: '100%', maxWidth: '440px', background: '#fffdfa', borderRadius: '1rem', boxShadow: 'none' },
    card: { background: 'transparent', boxShadow: 'none', border: 'none' },
    footer: { background: 'transparent', boxShadow: 'none', border: 'none' },
    headerTitle: { color: '#3f3039', fontWeight: '600' },
    headerSubtitle: { color: '#81717a' },
    socialButtonsBlockButtonText: { color: '#3f3039', fontWeight: '600' },
    formFieldLabel: { color: '#3f3039', fontWeight: '500' },
    footerActionLink: { color: '#a84560', fontWeight: '600' },
    footerActionText: { color: '#81717a' },
    dividerText: { color: '#81717a' },
    formFieldInput: { color: '#3f3039', background: '#fffdfa', borderColor: '#d8cbc4' },
    formButtonPrimary: { background: '#c85e77', color: '#fffdfa' },
    alertText: { color: '#3f3039' },
  },
};
const images = {
  hero: `${basePath}/recipes/quinoa-chickpea-bowl.jpg`,
  bowl: `${basePath}/recipes/berry-overnight-oats.jpg`,
  table: `${basePath}/recipes/roasted-vegetable-lentil-salad.jpg`,
};
function formatMoney(amount: number, currency: string) {
  const code = currency.trim().toUpperCase();
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'code' }).format(amount);
  } catch {
    return `${amount.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 3 })} ${code}`;
  }
}

type CartLine = { product: Product; quantity: number };
type CartContextValue = {
  lines: CartLine[];
  add: (product: Product) => void;
  setQuantity: (id: number, quantity: number) => void;
  remove: (id: number) => void;
  clear: () => void;
  total: number;
};
const CartContextInternal = createContext<CartContextValue | null>(null);
function useCart() {
  const value = useContext(CartContextInternal);
  if (!value) throw new Error('useCart must be used inside CartContext');
  return value;
}
function CartContext({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const { user } = useUser();
  const userId = user?.id ?? null;
  const previousUserId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (previousUserId.current !== undefined && previousUserId.current !== userId) {
      setLines([]);
    }
    previousUserId.current = userId;
  }, [userId]);
  const add = (product: Product) => setLines((current) => {
    const found = current.find((line) => line.product.id === product.id);
    if (found) return current.map((line) => line.product.id === product.id ? { ...line, quantity: Math.min(line.quantity + 1, product.stock) } : line);
    return [...current, { product, quantity: 1 }];
  });
  const setQuantity = (id: number, quantity: number) => setLines((current) => quantity < 1 ? current.filter((line) => line.product.id !== id) : current.map((line) => line.product.id === id ? { ...line, quantity: Math.min(quantity, line.product.stock) } : line));
  const remove = (id: number) => setLines((current) => current.filter((line) => line.product.id !== id));
  const total = lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  return <CartContextInternal.Provider value={{ lines, add, setQuantity, remove, clear: () => setLines([]), total }}>{children}</CartContextInternal.Provider>;
}

function Image({ src, alt, className }: { src?: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <div aria-label={alt} className={cn('flex items-center justify-center bg-secondary text-primary/60', className)}><Leaf className="h-8 w-8" /></div>;
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />;
}
function Logo() {
  return <Link href="/" data-testid="link-logo" className="flex items-center gap-2.5"><img src={brandLogo} alt="Nourish Hub" className="h-10 w-10 rounded-xl object-cover" /><span className="font-display text-[22px] font-semibold tracking-tight text-primary">Nourish Hub</span></Link>;
}
function Status({ children, tone = 'soft' }: { children: ReactNode; tone?: 'soft' | 'warm' | 'green' | 'red' }) {
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[.11em]', tone === 'green' && 'bg-primary/10 text-primary', tone === 'warm' && 'bg-accent/20 text-foreground', tone === 'red' && 'bg-destructive/10 text-destructive', tone === 'soft' && 'bg-secondary text-muted-foreground')}>{children}</span>;
}
function Loading({ label = 'Loading your Nourish space' }: { label?: string }) {
  return <div className="flex min-h-[220px] items-center justify-center rounded-3xl bg-card p-10 shadow-soft"><div className="text-center"><div className="mx-auto mb-4 h-8 w-8 animate-pulse rounded-full bg-accent/60" /><p className="text-sm text-muted-foreground">{label}</p></div></div>;
}
function QueryState({ loading, error, empty, children }: { loading?: boolean; error?: boolean; empty?: boolean; children: ReactNode }) {
  if (loading) return <Loading />;
  if (error) return <div className="flex min-h-[180px] items-center justify-center rounded-3xl border border-destructive/20 bg-destructive/5 p-8 text-center"><div><CircleAlert className="mx-auto mb-3 h-7 w-7 text-destructive" /><p className="font-semibold">We couldn’t bring that in right now.</p><p className="mt-1 text-sm text-muted-foreground">Please try again in a moment.</p></div></div>;
  if (empty) return <div className="flex min-h-[180px] items-center justify-center rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center"><div><Leaf className="mx-auto mb-3 h-7 w-7 text-primary/45" /><p className="font-semibold">A quiet shelf for now</p><p className="mt-1 text-sm text-muted-foreground">Check back soon for more nourishing ideas.</p></div></div>;
  return <>{children}</>;
}

function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lines, setQuantity, remove, total, clear } = useCart();
  const currency = lines[0]?.product.currency ?? '';
  const hasMixedCurrencies = lines.some((line) => line.product.currency !== currency);
  const [checkout, setCheckout] = useState(false);
  const [form, setForm] = useState({ customerName: '', phone: '', shippingAddress: '' });
  const [notice, setNotice] = useState('');
  const createOrder = useCreateOrder();
  const profile = useGetProfile({ query: { queryKey: getGetProfileQueryKey(), enabled: open, retry: false } });
  const qc = useQueryClient();
  const submit = () => {
    if (!profile.data) { setNotice('Sign in to reserve your basket.'); return; }
    if (!form.customerName || !form.phone || form.shippingAddress.length < 8) { setNotice('Add your name, phone and delivery address.'); return; }
    createOrder.mutate({ data: { ...form, items: lines.map((line) => ({ productId: line.product.id, quantity: line.quantity })) } }, {
      onSuccess: () => { clear(); setCheckout(false); setNotice('Order reserved. Payment is not configured yet, so no charge was made.'); qc.invalidateQueries({ queryKey: getListMyOrdersQueryKey() }); },
      onError: () => setNotice('We couldn’t reserve this order. Please try again.'),
    });
  };
  if (!open) return null;
  return <div className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm" onClick={onClose}><aside role="dialog" aria-label="Your basket" onClick={(event) => event.stopPropagation()} className="absolute end-0 top-0 flex h-full w-full max-w-md flex-col bg-background p-5 shadow-lift rise">
    <div className="flex items-center justify-between border-b border-border pb-4"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">Your basket</p><h2 className="font-display text-2xl font-semibold">{lines.length ? `${lines.length} thoughtful picks` : 'A little room'}</h2></div><button type="button" data-testid="button-close-cart" onClick={onClose} className="rounded-full p-2 hover:bg-secondary"><X className="h-5 w-5" /></button></div>
    {!lines.length ? <div className="flex flex-1 flex-col items-center justify-center text-center"><ShoppingBag className="mb-4 h-10 w-10 text-primary/40" /><p className="font-semibold">Your basket is waiting</p><p className="mt-1 max-w-[230px] text-sm text-muted-foreground">Pick something you’ll feel good about bringing home.</p><Link href="/" onClick={onClose} className="mt-5 text-sm font-semibold text-primary underline underline-offset-4">Browse the shelves</Link></div> :
      <div className="flex-1 overflow-y-auto py-5">{lines.map((line) => <div key={line.product.id} className="mb-4 flex gap-3" data-testid={`cart-line-${line.product.id}`}><Image src={line.product.imageUrl} alt={line.product.name} className="h-16 w-16 rounded-2xl object-cover" /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{line.product.name}</p><p className="text-sm text-muted-foreground">{formatMoney(line.product.price, line.product.currency)}</p><div className="mt-2 flex items-center gap-2"><button type="button" data-testid={`button-decrease-${line.product.id}`} onClick={() => setQuantity(line.product.id, line.quantity - 1)} className="grid h-7 w-7 place-items-center rounded-full border border-border"><Minus className="h-3 w-3" /></button><span className="w-4 text-center text-sm">{line.quantity}</span><button type="button" data-testid={`button-increase-${line.product.id}`} onClick={() => setQuantity(line.product.id, line.quantity + 1)} className="grid h-7 w-7 place-items-center rounded-full border border-border"><Plus className="h-3 w-3" /></button><button type="button" data-testid={`button-remove-${line.product.id}`} onClick={() => remove(line.product.id)} className="ms-auto text-xs text-muted-foreground underline">Remove</button></div></div></div>)}</div>}
    {lines.length > 0 && <div className="border-t border-border pt-4"><div className="mb-4 flex items-center justify-between"><span className="text-sm text-muted-foreground">Basket total</span><strong className="font-display text-2xl">{hasMixedCurrencies ? 'Mixed currency' : formatMoney(total, currency)}</strong></div>{hasMixedCurrencies && <p className="mb-3 text-xs text-destructive">Products in one basket must use the same currency.</p>}<div className="mb-3 flex items-center gap-2 rounded-2xl bg-accent/12 p-3 text-xs text-foreground"><CreditCard className="h-4 w-4 shrink-0 text-primary" /> Payment is not configured. You won’t be charged.</div>{!checkout ? <Button className="w-full rounded-full" disabled={hasMixedCurrencies} data-testid="button-checkout" onClick={() => setCheckout(true)}>Continue to delivery <ArrowRight className="h-4 w-4" /></Button> : <div className="space-y-2"><Input data-testid="input-order-name" placeholder="Full name" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} /><Input data-testid="input-order-phone" placeholder="Phone number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /><Textarea data-testid="input-order-address" placeholder="Delivery address" value={form.shippingAddress} onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })} /><Button className="w-full rounded-full" disabled={createOrder.isPending} data-testid="button-reserve-order" onClick={submit}>{createOrder.isPending ? 'Reserving…' : 'Reserve order'}</Button></div>}{notice && <p className="mt-3 text-center text-xs text-muted-foreground">{notice}</p>}</div>}
  </aside></div>;
}

function Shell({ children }: { children: ReactNode }) {
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { lines } = useCart();
  const { user } = useUser();
  const userId = user?.id ?? null;
  const { signOut } = useClerk();
  const profile = useGetProfile({ query: { queryKey: getGetProfileQueryKey(), enabled: !!userId, retry: false } });
  const nav = [
    { href: '/', label: 'Home' },
    { href: '/shelf', label: 'The Shelf' },
    { href: '/recipes', label: 'Recipes' },
    { href: '/consultations', label: 'Talk to a nutritionist' },
    { href: '/orders', label: 'Orders' },
    ...(profile.data?.role === 'admin' ? [{ href: '/admin', label: 'Admin' }] : []),
  ];
  return <div className="grain min-h-[100dvh]"><header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-xl"><div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8"><Logo /><nav className="hidden items-center gap-7 lg:flex">{nav.map((item) => <Link key={item.href} href={item.href} data-testid={`link-nav-${item.label.toLowerCase().replaceAll(' ', '-')}`} className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary">{item.label}</Link>)}</nav><div className="flex items-center gap-2">{userId ? <><Link href="/account" data-testid="link-account" className="hidden items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-primary hover:bg-secondary sm:flex"><UserRound className="h-4 w-4" /> Account</Link><button type="button" onClick={() => signOut({ redirectUrl: basePath || '/' })} data-testid="button-sign-out" className="hidden rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-secondary sm:block">Sign out</button></> : <Link href="/sign-in" data-testid="link-sign-in" className="hidden rounded-full px-3 py-2 text-sm font-semibold text-primary hover:bg-secondary sm:block">Sign in</Link>}<button type="button" onClick={() => setCartOpen(true)} data-testid="button-open-cart" className="relative grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground shadow-soft"><ShoppingBag className="h-4 w-4" />{lines.length > 0 && <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-foreground">{lines.length}</span>}</button><button type="button" onClick={() => setMobileOpen(!mobileOpen)} data-testid="button-mobile-menu" className="grid h-10 w-10 place-items-center rounded-full border border-border lg:hidden">{mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}</button></div></div>{mobileOpen && <nav className="border-t border-border bg-background px-5 py-3 lg:hidden">{nav.concat([{ href: '/account', label: 'Account' }]).map((item) => <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} data-testid={`link-mobile-${item.label.toLowerCase().replaceAll(' ', '-')}`} className="block border-b border-border/60 py-3 text-sm font-semibold">{item.label}</Link>)}<div className="flex gap-4 pt-3">{userId ? <button type="button" onClick={() => signOut({ redirectUrl: basePath || '/' })} className="text-sm font-semibold text-primary">Sign out</button> : <Link href="/sign-in" onClick={() => setMobileOpen(false)} className="text-sm font-semibold text-primary">Sign in</Link>}</div></nav>}</header><main>{children}</main><footer className="mt-20 border-t border-border bg-secondary/40"><div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-end md:justify-between lg:px-8"><div><Logo /><p className="mt-3 max-w-xs text-sm leading-6 text-muted-foreground">A calmer way to choose food, learn what works for you, and get a little expert help.</p></div><div className="text-start text-xs text-muted-foreground"><p>Made for everyday living.</p><p className="mt-1">English · العربية</p></div></div></footer><CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} /></div>;
}

function ProductCard({ product }: { product: Product }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const addProduct = () => { add(product); setAdded(true); window.setTimeout(() => setAdded(false), 1200); };
  return <article className="group overflow-hidden rounded-3xl border border-border/80 bg-card shadow-soft transition-transform hover:-translate-y-1" data-testid={`card-product-${product.id}`}><div className="relative aspect-[1.18] overflow-hidden bg-secondary"><Image src={product.imageUrl} alt={product.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /><div className="absolute start-3 top-3 flex flex-wrap gap-1">{product.dietaryTags?.slice(0, 2).map((tag) => <Status key={tag} tone="green">{tag}</Status>)}</div></div><div className="p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-[11px] font-semibold uppercase tracking-[.13em] text-muted-foreground">{product.category}</p><h3 className="mt-1 font-display text-xl font-semibold">{product.name}</h3></div><span className="whitespace-nowrap text-sm font-semibold text-primary">{formatMoney(product.price, product.currency)}</span></div><p className="mt-2 line-clamp-2 text-sm leading-5 text-muted-foreground">{product.description}</p><div className="mt-4 rounded-2xl bg-secondary/60 px-3 py-2.5"><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted-foreground">Nutrition per {product.servingSize}</p><div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-xs"><span>{product.calories} kcal</span><span>{product.protein}g protein</span><span>{product.carbs}g carbs</span><span>{product.fat}g fat</span></div></div><div className="mt-4 flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">{product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</span><Button size="sm" className="rounded-full" disabled={product.stock < 1} data-testid={`button-add-product-${product.id}`} onClick={addProduct}>{added ? <Check className="h-4 w-4" /> : product.stock < 1 ? <CircleAlert className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {added ? 'Added' : product.stock < 1 ? 'Sold out' : 'Add'}</Button></div></div></article>;
}
function RecipeCard({ recipe }: { recipe: Recipe }) {
  return <Link href={`/recipes/${recipe.id}`} data-testid={`card-recipe-${recipe.id}`} className="group block overflow-hidden rounded-3xl border border-border/80 bg-card shadow-soft transition-transform hover:-translate-y-1"><div className="relative aspect-[1.35] overflow-hidden bg-secondary"><Image src={recipe.imageUrl} alt={recipe.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /><span className="absolute bottom-3 start-3 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold text-primary backdrop-blur">{recipe.prepMinutes} min</span></div><div className="p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.11em] text-primary">{[recipe.dietType, recipe.goal].filter((value) => value && value.toLowerCase() !== 'unspecified').map((value, index) => <span key={value}>{index > 0 && <span className="text-border">•</span>}{value}</span>)}</div><h3 className="mt-2 font-display text-xl font-semibold leading-6">{recipe.title}</h3><p className="mt-2 line-clamp-2 text-sm leading-5 text-muted-foreground">{recipe.description}</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">View recipe <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></span></div></Link>;
}

function Home() {
  const products = useListProducts(undefined, { query: { queryKey: getListProductsQueryKey(), staleTime: 30_000 } });
  const recipes = useListRecipes(undefined, { query: { queryKey: getListRecipesQueryKey(), staleTime: 30_000 } });
  const health = useHealthCheck();
  return <Shell><section className="soft-grid overflow-hidden"><div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-14 sm:px-6 md:grid-cols-[1.05fr_.95fr] md:pb-24 md:pt-20 lg:px-8"><div className="rise"><div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[.14em] text-primary"><Sparkles className="h-3.5 w-3.5" /> Food that fits your life</div><h1 className="max-w-2xl font-display text-5xl font-semibold leading-[.98] tracking-[-.035em] text-balance sm:text-6xl lg:text-[76px]">Small choices.<br /><em className="text-primary">A better rhythm.</em></h1><p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">Nourish Hub brings together nutrition-conscious staples, realistic recipes, and a human voice when you need it. Made for the way the Gulf actually eats.</p><div className="mt-8 flex flex-wrap gap-3"><Link href="/shelf" data-testid="link-hero-shop" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-soft transition-transform hover:-translate-y-0.5">Explore the shelf <ArrowRight className="h-4 w-4" /></Link><Link href="/consultations" data-testid="link-hero-consult" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary/25 bg-background/70 px-6 py-3 text-sm font-semibold text-primary">Talk to someone <Stethoscope className="h-4 w-4" /></Link></div><div className="mt-8 flex items-center gap-3 text-xs text-muted-foreground"><span className="flex -space-x-2"><span className="grid h-7 w-7 place-items-center rounded-full border-2 border-background bg-accent text-[10px] font-bold">N</span><span className="grid h-7 w-7 place-items-center rounded-full border-2 border-background bg-primary text-[10px] font-bold text-primary-foreground">R</span><span className="grid h-7 w-7 place-items-center rounded-full border-2 border-background bg-secondary text-[10px] font-bold">S</span></span><span>Thoughtful picks from a growing Gulf community</span></div></div><div className="relative mx-auto w-full max-w-[520px] rise rise-delay-2"><div className="absolute -end-8 -top-8 h-28 w-28 rounded-full bg-accent/30 blur-2xl" /><div className="overflow-hidden rounded-[42%_42%_18%_18%] border-[10px] border-background bg-secondary shadow-lift"><Image src={images.hero} alt="Colorful nourishing meal on a table" className="aspect-[.88] w-full object-cover" /></div><div className="absolute -bottom-5 -start-5 max-w-[190px] rounded-2xl border border-border bg-card p-4 shadow-lift"><div className="mb-2 flex items-center gap-1 text-accent"><Star className="h-3.5 w-3.5 fill-current" /><Star className="h-3.5 w-3.5 fill-current" /><Star className="h-3.5 w-3.5 fill-current" /><Star className="h-3.5 w-3.5 fill-current" /><Star className="h-3.5 w-3.5 fill-current" /></div><p className="text-sm font-semibold leading-5">“Finally, food advice that feels doable.”</p><p className="mt-2 text-[11px] text-muted-foreground">— Reem, Kuwait City</p></div><div className="absolute -end-4 top-16 rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-lift"><p className="text-[10px] uppercase tracking-[.14em] text-primary-foreground/70">Today’s cue</p><p className="mt-1 font-display text-lg">Eat with ease.</p></div></div></div></section><section className="border-y border-border bg-card/70"><div className="mx-auto flex max-w-7xl overflow-hidden px-4 py-4 sm:px-6 lg:px-8"><div className="marquee flex min-w-max items-center gap-8 text-sm font-semibold text-muted-foreground"><span className="flex items-center gap-2"><Leaf className="h-4 w-4 text-primary" /> Pantry, made clearer</span><span className="text-accent">✦</span><span className="flex items-center gap-2"><Stethoscope className="h-4 w-4 text-primary" /> Guidance without guilt</span><span className="text-accent">✦</span><span className="flex items-center gap-2"><Heart className="h-4 w-4 text-primary" /> Recipes for real evenings</span><span className="text-accent">✦</span><span className="flex items-center gap-2"><Leaf className="h-4 w-4 text-primary" /> Pantry, made clearer</span></div></div></section><section id="shelf" className="scroll-mt-20 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-xs font-semibold uppercase tracking-[.17em] text-primary">The Nourish shelf</p><h2 className="mt-2 font-display text-4xl font-semibold tracking-tight">Good things, chosen slowly.</h2></div><Link href="/recipes" data-testid="link-browse-recipes" className="text-sm font-semibold text-primary underline underline-offset-4">See all recipes <ArrowRight className="ms-1 inline h-3.5 w-3.5" /></Link></div><div className="mt-8"><QueryState loading={products.isLoading} error={!!products.error} empty={!products.isLoading && !products.data?.length}><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.data?.slice(0, 4).map((product) => <ProductCard key={product.id} product={product} />)}</div></QueryState></div></section><section className="mx-auto grid max-w-7xl gap-10 px-4 pb-20 sm:px-6 md:grid-cols-[.8fr_1.2fr] lg:px-8"><div className="rounded-[32px] bg-primary p-8 text-primary-foreground shadow-soft sm:p-10"><p className="text-xs font-semibold uppercase tracking-[.17em] text-primary-foreground/70">A little context helps</p><h2 className="mt-3 font-display text-4xl font-semibold leading-none">Your food,<br />your why.</h2><p className="mt-5 text-sm leading-6 text-primary-foreground/75">Set your goals once, then let Nourish make the next choice feel lighter.</p><Link href="/account" data-testid="link-set-goals" className="mt-7 inline-flex items-center gap-2 rounded-full bg-secondary px-5 py-3 text-sm font-semibold text-secondary-foreground">Set your preferences <ArrowRight className="h-4 w-4" /></Link><div className="mt-10 border-t border-primary-foreground/15 pt-5 text-xs text-primary-foreground/65">{health.data?.status === 'ok' ? 'Nourish is online and ready for you.' : 'A calm shelf for your next meal.'}</div></div><div><div className="flex items-end justify-between"><div><p className="text-xs font-semibold uppercase tracking-[.17em] text-primary">From the recipe notebook</p><h2 className="mt-2 font-display text-4xl font-semibold tracking-tight">Practical, not precious.</h2></div><Link href="/recipes" data-testid="link-all-recipes" className="hidden text-sm font-semibold text-primary sm:block">Browse all <ArrowRight className="ms-1 inline h-3.5 w-3.5" /></Link></div><div className="mt-7 grid gap-5 sm:grid-cols-2"><QueryState loading={recipes.isLoading} error={!!recipes.error} empty={!recipes.isLoading && !recipes.data?.length}><>{recipes.data?.slice(0, 2).map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} />)}</></QueryState></div></div></section></Shell>;
}

function ShelfPage() {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const products = useListProducts(undefined, { query: { queryKey: getListProductsQueryKey(), staleTime: 30_000 } });
  const categories = useMemo(
    () => Array.from(new Set((products.data ?? []).map((product) => product.category.trim()).filter(Boolean))),
    [products.data],
  );
  const visibleProducts = useMemo(
    () => selectedCategory
      ? (products.data ?? []).filter((product) => product.category.trim() === selectedCategory)
      : products.data ?? [],
    [products.data, selectedCategory],
  );

  return (
    <Shell>
      <section className="soft-grid">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-20 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[.17em] text-primary">The Nourish shelf</p>
          <h1 className="mt-3 font-display text-5xl font-semibold tracking-tight">The Shelf</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            Thoughtful pantry staples, chosen to make everyday nourishment feel simpler.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.17em] text-primary">Browse the collection</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight">Good things, chosen slowly.</h2>
          </div>
          {!products.isLoading && !products.error && (
            <p className="text-sm text-muted-foreground">
              {visibleProducts.length} {visibleProducts.length === 1 ? 'product' : 'products'}
            </p>
          )}
        </div>
        <div role="group" aria-label="Filter products by category" className="mt-6 flex flex-wrap gap-2">
          {[null, ...categories].map((category) => (
            <button
              key={category ?? 'all'}
              type="button"
              aria-pressed={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
              className={cn(
                'rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
                selectedCategory === category
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary',
              )}
            >
              {category ?? 'All products'}
            </button>
          ))}
        </div>
        <div className="mt-8">
          <QueryState
            loading={products.isLoading}
            error={!!products.error}
            empty={!products.isLoading && !products.error && visibleProducts.length === 0}
          >
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleProducts.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          </QueryState>
        </div>
      </section>
    </Shell>
  );
}

function RecipesPage() {
  const [search, setSearch] = useState('');
  const [diet, setDiet] = useState('');
  const [goal, setGoal] = useState('');
  const [max, setMax] = useState('');
  const [contentType, setContentType] = useState('');
  const params = useMemo(() => ({
    search: search || undefined,
    dietType: diet || undefined,
    goal: goal || undefined,
    maxPrepMinutes: max ? Number(max) : undefined,
    contentType: (contentType || undefined) as 'written' | 'video' | undefined,
  }), [search, diet, goal, max, contentType]);
  const recipes = useListRecipes(params, { query: { queryKey: getListRecipesQueryKey(params) } });
  return (
    <Shell>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[.17em] text-primary">The recipe notebook</p>
          <h1 className="mt-3 font-display text-5xl font-semibold tracking-tight">What sounds good today?</h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">Search by craving, goal, or the amount of time you actually have.</p>
        </div>
        <div className="mt-9 rounded-3xl border border-border bg-card p-3 shadow-soft">
          <div className="flex flex-col gap-3 lg:flex-row">
            <label className="relative flex-1">
              <Search className="absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input data-testid="input-recipe-search" className="h-12 rounded-2xl border-0 bg-secondary ps-11" placeholder="Try “high protein” or “quick dinner”" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <div className="flex flex-wrap gap-2">
              <select data-testid="select-recipe-format" aria-label="Content format" className="h-12 rounded-2xl border border-border bg-background px-4 text-sm" value={contentType} onChange={(event) => setContentType(event.target.value)}><option value="">Any format</option><option value="written">Written</option><option value="video">Video</option></select>
              <select data-testid="select-recipe-diet" aria-label="Diet type" className="h-12 rounded-2xl border border-border bg-background px-4 text-sm" value={diet} onChange={(event) => setDiet(event.target.value)}><option value="">Any diet</option><option value="balanced">Balanced</option><option value="vegetarian">Vegetarian</option><option value="low-carb">Low carb</option></select>
              <select data-testid="select-recipe-goal" aria-label="Nutrition goal" className="h-12 rounded-2xl border border-border bg-background px-4 text-sm" value={goal} onChange={(event) => setGoal(event.target.value)}><option value="">Any goal</option><option value="energy">Energy</option><option value="high-protein">High protein</option><option value="light">Light & easy</option></select>
              <select data-testid="select-recipe-time" aria-label="Preparation time" className="h-12 rounded-2xl border border-border bg-background px-4 text-sm" value={max} onChange={(event) => setMax(event.target.value)}><option value="">Any time</option><option value="20">20 min or less</option><option value="35">35 min or less</option></select>
            </div>
          </div>
        </div>
        <div className="mt-10 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{recipes.data?.length ?? 0} recipes to explore</p>
          <span className="flex items-center gap-2 text-xs text-muted-foreground"><SlidersHorizontal className="h-3.5 w-3.5" /> Filters update live</span>
        </div>
        <div className="mt-5">
          <QueryState loading={recipes.isLoading} error={!!recipes.error} empty={!recipes.isLoading && !recipes.data?.length}>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{recipes.data?.map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} />)}</div>
          </QueryState>
        </div>
      </div>
    </Shell>
  );
}

function recipeVideoEmbedUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    let videoId: string | null = null;
    if (host === 'youtu.be') videoId = url.pathname.split('/').filter(Boolean)[0] ?? null;
    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
      videoId = url.searchParams.get('v') ?? url.pathname.match(/^\/(?:embed|shorts)\/([^/?]+)/)?.[1] ?? null;
    }
    if (videoId && /^[\w-]{6,}$/.test(videoId)) return `https://www.youtube-nocookie.com/embed/${videoId}`;
    if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
      const vimeoId = url.pathname.match(/(?:^|\/)(\d{6,})(?:\/|$)/)?.[1];
      if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}`;
    }
  } catch {
    return null;
  }
  return null;
}

function RecipeDetail() {
  const { id } = useParams<{ id: string }>();
  const recipe = useGetRecipe(Number(id), { query: { queryKey: getGetRecipeQueryKey(Number(id)), enabled: !!id } });
  const { add } = useCart();
  const products = useListProducts(undefined, { query: { queryKey: getListProductsQueryKey(), staleTime: 30_000 } });
  const productsById = useMemo(() => new Map(products.data?.map((product) => [product.id, product]) ?? []), [products.data]);
  const videoEmbedUrl = recipe.data?.videoUrl ? recipeVideoEmbedUrl(recipe.data.videoUrl) : null;
  return (
    <Shell>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Link href="/recipes" data-testid="link-back-recipes" className="inline-flex items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft className="h-4 w-4" /> All recipes</Link>
        <QueryState loading={recipe.isLoading} error={!!recipe.error} empty={!recipe.isLoading && !recipe.data}>
          {recipe.data && (
            <article className="mt-8 grid gap-10 lg:grid-cols-[.92fr_1.08fr]">
              <div>
                <div className="overflow-hidden rounded-[36px] bg-secondary shadow-soft">
                  <Image src={recipe.data.imageUrl} alt={recipe.data.title} className="aspect-[.9] w-full object-cover" />
                </div>
                <div className="mt-5 grid grid-cols-4 gap-2 rounded-2xl bg-card p-3 shadow-soft">
                  <Metric label="Prep" value={`${recipe.data.prepMinutes} min`} />
                  <Metric label="Serves" value={recipe.data.servings} />
                  <Metric label="Calories" value={`${recipe.data.calories} kcal`} />
                  <Metric label="Goal" value={recipe.data.goal.toLowerCase() === 'unspecified' ? 'Not specified' : recipe.data.goal} />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-card p-4 shadow-soft sm:grid-cols-4">
                  <Metric label="Protein / serve" value={`${recipe.data.protein}g`} />
                  <Metric label="Carbs / serve" value={`${recipe.data.carbs}g`} />
                  <Metric label="Fat / serve" value={`${recipe.data.fat}g`} />
                  <Metric label="Calories / serve" value={`${recipe.data.calories} kcal`} />
                </div>
              </div>
              <div className="py-2">
                <div className="flex flex-wrap gap-2">
                  {recipe.data.dietType.toLowerCase() !== 'unspecified' && <Status tone="green">{recipe.data.dietType}</Status>}
                  <Status tone="warm">{recipe.data.contentType}</Status>
                </div>
                <h1 className="mt-5 max-w-2xl font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl">{recipe.data.title}</h1>
                <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">{recipe.data.description}</p>
                {videoEmbedUrl && (
                  <div className="mt-6 aspect-video overflow-hidden rounded-3xl bg-foreground/5 shadow-soft">
                    <iframe
                      src={videoEmbedUrl}
                      title={`${recipe.data.title} video`}
                      loading="lazy"
                      allow="accelerometer; encrypted-media; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                      className="h-full w-full"
                    />
                  </div>
                )}
                {recipe.data.videoUrl && !videoEmbedUrl && (
                  <a href={recipe.data.videoUrl} target="_blank" rel="noreferrer" data-testid="link-recipe-video" className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Watch the guide <ArrowRight className="h-4 w-4" /></a>
                )}
                <div className="mt-10 grid gap-8 border-t border-border pt-8 sm:grid-cols-2">
                  <div>
                    <h2 className="font-display text-2xl font-semibold">Gather</h2>
                    <ul className="mt-4 space-y-3">
                      {recipe.data.ingredients.map((ingredient) => {
                        const linkedProduct = ingredient.productId ? productsById.get(ingredient.productId) : undefined;
                        return (
                          <li key={`${ingredient.name}-${ingredient.quantity}`} className="flex items-start justify-between gap-3 border-b border-border/70 pb-3 text-sm">
                            <div>
                              <span>{ingredient.name}</span>
                              {linkedProduct && (
                                <div className="mt-2 flex items-center gap-2">
                                  <Link href="/#shelf" className="text-xs font-semibold text-primary underline underline-offset-2">Store product</Link>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 rounded-full px-3 text-xs"
                                    disabled={linkedProduct.stock < 1}
                                    data-testid={`button-add-ingredient-${linkedProduct.id}`}
                                    onClick={() => add(linkedProduct)}
                                  >
                                    {linkedProduct.stock < 1 ? 'Sold out' : 'Add'}
                                  </Button>
                                </div>
                              )}
                            </div>
                            <span className="shrink-0 text-muted-foreground">{ingredient.quantity}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-semibold">Make it</h2>
                    <ol className="mt-4 space-y-4">
                      {recipe.data.steps.map((step, index) => (
                        <li key={`${index}-${step}`} className="flex gap-3 text-sm leading-6">
                          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent/30 text-xs font-bold">{index + 1}</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>
            </article>
          )}
        </QueryState>
      </div>
    </Shell>
  );
}
function Metric({ label, value }: { label: string; value: string | number }) { return <div className="border-e border-border px-2 last:border-0"><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted-foreground">{label}</p><p className="mt-1 truncate text-sm font-semibold">{value}</p></div>; }
function AuthWall({ title = 'A more personal part of Nourish', copy = 'Sign in to save your preferences, reserve a consultation, or track a delivery.' }: { title?: string; copy?: string }) {
  return <div className="mx-auto max-w-xl rounded-3xl border border-border bg-card p-8 text-center shadow-soft sm:p-12"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary text-primary-foreground"><LockKeyhole className="h-6 w-6" /></div><h2 className="mt-5 font-display text-3xl font-semibold">{title}</h2><p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-muted-foreground">{copy}</p><div className="mt-6 flex justify-center gap-3"><Link href="/sign-in" data-testid="link-auth-sign-in" className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"><LogIn className="h-4 w-4" /> Sign in</Link><Link href="/sign-up" data-testid="link-auth-sign-up" className="inline-flex items-center rounded-full border border-border px-5 py-3 text-sm font-semibold">Create account</Link></div></div>;
}

function Consultations() {
  const profile = useGetProfile({ query: { queryKey: getGetProfileQueryKey(), retry: false } });
  const slots = useListConsultationSlots(undefined, { query: { queryKey: getListConsultationSlotsQueryKey(), enabled: !!profile.data } });
  const bookings = useListMyBookings({ query: { queryKey: getListMyBookingsQueryKey(), enabled: !!profile.data } });
  const createInquiry = useCreateInquiry();
  const book = useBookConsultation();
  const qc = useQueryClient();
  const [question, setQuestion] = useState('');
  const [topic, setTopic] = useState('everyday eating');
  const [note, setNote] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const messages = useListBookingMessages(selectedBooking ?? 0, { query: { queryKey: getListBookingMessagesQueryKey(selectedBooking ?? 0), enabled: !!selectedBooking } });
  const sendMessage = useSendBookingMessage();
  const submitQuestion = () => { if (question.length < 10) return; createInquiry.mutate({ data: { question, topic } }, { onSuccess: () => setQuestion('') }); };
  const bookSlot = (slot: ConsultationSlot) => book.mutate({ data: { slotId: slot.id, note } }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListMyBookingsQueryKey() }); qc.invalidateQueries({ queryKey: getListConsultationSlotsQueryKey() }); setNote(''); } });
  if (profile.isLoading) return <Shell><div className="mx-auto max-w-7xl px-4 py-12"><Loading /></div></Shell>;
  if (profile.error || !profile.data) return <Shell><div className="mx-auto max-w-7xl px-4 py-16"><AuthWall title="Make space for your questions" /></div></Shell>;
  return <Shell><div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"><div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[.17em] text-primary">Human support</p><h1 className="mt-3 font-display text-5xl font-semibold tracking-tight">You don’t have to figure it out alone.</h1><p className="mt-4 text-base leading-7 text-muted-foreground">Ask a question or choose a short, practical conversation with a Nourish nutritionist.</p></div><div className="mt-10 grid gap-6 lg:grid-cols-[.8fr_1.2fr]"><section className="rounded-3xl bg-primary p-7 text-primary-foreground shadow-soft sm:p-8"><div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-2xl bg-secondary text-secondary-foreground"><MessageCircle className="h-5 w-5" /></div><div><p className="text-xs uppercase tracking-[.14em] text-primary-foreground/65">Ask the team</p><h2 className="font-display text-2xl font-semibold">A question on your mind?</h2></div></div><Textarea data-testid="input-inquiry-question" className="mt-7 min-h-32 border-0 bg-primary-foreground/10 text-primary-foreground placeholder:text-primary-foreground/55" placeholder="Tell us what you’re navigating…" value={question} onChange={(e) => setQuestion(e.target.value)} /><select data-testid="select-inquiry-topic" className="mt-3 h-11 w-full rounded-2xl border-0 bg-primary-foreground/10 px-4 text-sm text-primary-foreground" value={topic} onChange={(e) => setTopic(e.target.value)}><option className="text-foreground" value="everyday eating">Everyday eating</option><option className="text-foreground" value="goals">Health goals</option><option className="text-foreground" value="dietary needs">Dietary needs</option></select><Button variant="secondary" className="mt-4 w-full rounded-full" disabled={createInquiry.isPending || question.length < 10} data-testid="button-submit-inquiry" onClick={submitQuestion}>{createInquiry.isPending ? 'Sending…' : 'Send question'} <Send className="h-4 w-4" /></Button>{createInquiry.isSuccess && <p className="mt-3 text-xs text-primary-foreground/75">Sent. Our team will follow up here.</p>}</section><section className="rounded-3xl border border-border bg-card p-7 shadow-soft sm:p-8"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-primary">Find a time</p><h2 className="mt-1 font-display text-3xl font-semibold">Available conversations</h2></div><CalendarDays className="h-6 w-6 text-primary" /></div><div className="mt-6 space-y-3">{slots.isLoading ? <Loading label="Finding open times" /> : slots.error ? <QueryState error>{null}</QueryState> : slots.data?.filter((slot) => slot.available).length ? slots.data.filter((slot) => slot.available).slice(0, 5).map((slot) => <div key={slot.id} className="flex flex-col gap-3 rounded-2xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold">{new Date(slot.startsAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</p><p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><Clock3 className="h-3.5 w-3.5" /> {new Date(slot.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · {slot.consultantName}</p></div><Button size="sm" className="rounded-full" data-testid={`button-book-slot-${slot.id}`} disabled={book.isPending} onClick={() => bookSlot(slot)}>Book this time</Button></div>) : <QueryState empty>{null}</QueryState>}</div><Input data-testid="input-booking-note" className="mt-4 rounded-2xl" placeholder="Optional note for your nutritionist" value={note} onChange={(e) => setNote(e.target.value)} /></section></div><section className="mt-8 rounded-3xl border border-border bg-card p-7 shadow-soft"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-primary">Your care thread</p><h2 className="mt-1 font-display text-3xl font-semibold">Appointments & messages</h2></div><Stethoscope className="h-6 w-6 text-primary" /></div><div className="mt-6 grid gap-5 lg:grid-cols-[.8fr_1.2fr]"><div className="space-y-3">{bookings.isLoading ? <Loading /> : bookings.data?.length ? bookings.data.map((booking) => <button type="button" key={booking.id} data-testid={`button-select-booking-${booking.id}`} onClick={() => setSelectedBooking(booking.id)} className={cn('w-full rounded-2xl border p-4 text-start transition-colors', selectedBooking === booking.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-secondary')}><div className="flex items-center justify-between gap-3"><p className="font-semibold">{booking.consultantName}</p><Status tone={booking.status === 'confirmed' ? 'green' : 'soft'}>{booking.status}</Status></div><p className="mt-2 text-sm text-muted-foreground">{new Date(booking.startsAt).toLocaleString()}</p></button>) : <QueryState empty>{null}</QueryState>}</div><div className="min-h-52 rounded-2xl bg-secondary/60 p-4">{selectedBooking ? <><div className="mb-4 flex items-center gap-2 border-b border-border pb-3 text-sm font-semibold"><MessageCircle className="h-4 w-4 text-primary" /> Conversation</div><div className="max-h-56 space-y-3 overflow-y-auto">{messages.isLoading ? <p className="text-sm text-muted-foreground">Loading messages…</p> : messages.data?.length ? messages.data.map((item) => <div key={item.id} className={cn('max-w-[85%] rounded-2xl px-3 py-2 text-sm', item.senderRole === 'customer' ? 'ms-auto bg-primary text-primary-foreground' : 'bg-card')}>{item.text}<p className="mt-1 text-[10px] opacity-60">{new Date(item.createdAt).toLocaleString()}</p></div>) : <p className="text-sm text-muted-foreground">Your conversation will appear here.</p>}</div><div className="mt-4 flex gap-2"><Input data-testid="input-booking-message" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write a message…" /><Button size="icon" className="shrink-0 rounded-full" data-testid="button-send-message" disabled={!message.trim() || sendMessage.isPending} onClick={() => sendMessage.mutate({ id: selectedBooking, data: { text: message } }, { onSuccess: () => { setMessage(''); qc.invalidateQueries({ queryKey: getListBookingMessagesQueryKey(selectedBooking) }); } })}><Send className="h-4 w-4" /></Button></div></> : <div className="flex h-full min-h-44 items-center justify-center text-center text-sm text-muted-foreground">Select an appointment to open its conversation.</div>}</div></div></section></div></Shell>;
}

function Account() {
  const profile = useGetProfile({ query: { queryKey: getGetProfileQueryKey(), retry: false } });
  const update = useUpdateProfile();
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: '', goals: '', preferences: '', language: 'en' });
  useEffect(() => { if (profile.data) setForm({ name: profile.data.name, goals: profile.data.healthGoals.join(', '), preferences: profile.data.dietaryPreferences.join(', '), language: profile.data.preferredLanguage }); }, [profile.data]);
  useEffect(() => { document.documentElement.lang = form.language; document.documentElement.dir = form.language === 'ar' ? 'rtl' : 'ltr'; return () => { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; }; }, [form.language]);
  if (profile.isLoading) return <Shell><div className="mx-auto max-w-7xl px-4 py-12"><Loading /></div></Shell>;
  if (profile.error || !profile.data) return <Shell><div className="mx-auto max-w-7xl px-4 py-16"><AuthWall title="Your Nourish profile is yours" copy="Sign in to set goals, dietary preferences, and your language." /></div></Shell>;
  const save = () => update.mutate({ data: { name: form.name, healthGoals: form.goals.split(',').map((x) => x.trim()).filter(Boolean), dietaryPreferences: form.preferences.split(',').map((x) => x.trim()).filter(Boolean), preferredLanguage: form.language as 'en' | 'ar' } }, { onSuccess: (next) => qc.setQueryData(getGetProfileQueryKey(), next) });
  return <Shell><div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8"><p className="text-xs font-semibold uppercase tracking-[.17em] text-primary">Your space</p><div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><h1 className="font-display text-5xl font-semibold tracking-tight">A profile that remembers.</h1><p className="mt-3 text-base text-muted-foreground">Keep the useful details close. You can change them whenever life changes.</p></div><div className="grid h-14 w-14 place-items-center rounded-2xl bg-accent/35 font-display text-2xl font-semibold text-primary">{profile.data.name?.charAt(0) || 'N'}</div></div><div className="mt-9 rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-8"><div className="grid gap-6 sm:grid-cols-2"><label className="text-sm font-semibold">Name<Input data-testid="input-profile-name" className="mt-2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label className="text-sm font-semibold">Email<Input data-testid="input-profile-email" className="mt-2 bg-secondary/60" value={profile.data.email} disabled /></label><label className="text-sm font-semibold sm:col-span-2">Health goals<span className="mt-1 block text-xs font-normal text-muted-foreground">Separate a few with commas — for example energy, strength, steadier days.</span><Input data-testid="input-profile-goals" className="mt-2" value={form.goals} onChange={(e) => setForm({ ...form, goals: e.target.value })} /></label><label className="text-sm font-semibold sm:col-span-2">Dietary preferences<span className="mt-1 block text-xs font-normal text-muted-foreground">Allergies, preferences, or ingredients you avoid.</span><Input data-testid="input-profile-preferences" className="mt-2" value={form.preferences} onChange={(e) => setForm({ ...form, preferences: e.target.value })} /></label><label className="text-sm font-semibold">Preferred language<select data-testid="select-profile-language" className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}><option value="en">English</option><option value="ar">العربية</option></select></label><div className="flex items-end justify-end"><Button className="rounded-full" data-testid="button-save-profile" disabled={update.isPending} onClick={save}>{update.isPending ? 'Saving…' : 'Save changes'} <Check className="h-4 w-4" /></Button></div></div>{update.isSuccess && <p className="mt-5 flex items-center gap-2 text-sm text-primary"><CircleCheck className="h-4 w-4" /> Your preferences are up to date.</p>}{update.error && <p className="mt-5 text-sm text-destructive">We couldn’t save that just now.</p>}</div><div className="mt-5 grid gap-4 sm:grid-cols-3"><div className="rounded-3xl bg-secondary p-5"><Languages className="h-5 w-5 text-primary" /><p className="mt-5 text-sm font-semibold">Bilingual by design</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Your language preference shapes the details we show.</p></div><div className="rounded-3xl bg-secondary p-5"><ShieldCheck className="h-5 w-5 text-primary" /><p className="mt-5 text-sm font-semibold">Private by default</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Your goals are used to make Nourish more relevant.</p></div><div className="rounded-3xl bg-secondary p-5"><Heart className="h-5 w-5 text-primary" /><p className="mt-5 text-sm font-semibold">No perfect days needed</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Small, repeatable choices count.</p></div></div></div></Shell>;
}

function Orders() {
  const profile = useGetProfile({ query: { queryKey: getGetProfileQueryKey(), retry: false } });
  const orders = useListMyOrders({ query: { queryKey: getListMyOrdersQueryKey(), enabled: !!profile.data } });
  if (profile.isLoading) return <Shell><div className="mx-auto max-w-7xl px-4 py-12"><Loading /></div></Shell>;
  if (profile.error || !profile.data) return <Shell><div className="mx-auto max-w-7xl px-4 py-16"><AuthWall title="Keep an eye on what’s coming" copy="Sign in to see reservations, delivery details, and order progress." /></div></Shell>;
  return <Shell><div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8"><p className="text-xs font-semibold uppercase tracking-[.17em] text-primary">Your orders</p><h1 className="mt-3 font-display text-5xl font-semibold tracking-tight">The journey home.</h1><p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">Every Nourish order starts as a reservation. We’ll keep the next step clear.</p><div className="mt-9"><QueryState loading={orders.isLoading} error={!!orders.error} empty={!orders.isLoading && !orders.data?.length}><div className="space-y-5">{orders.data?.map((order) => <OrderCard key={order.id} order={order} />)}</div></QueryState></div></div></Shell>;
}
function OrderCard({ order }: { order: Order }) {
  const steps = ['pending_payment', 'confirmed', 'preparing', 'shipped', 'delivered'];
  const current = steps.indexOf(order.status);
  return <article className="rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-7" data-testid={`card-order-${order.id}`}><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><div className="flex items-center gap-2"><Package className="h-5 w-5 text-primary" /><h2 className="font-display text-2xl font-semibold">Order #{order.id}</h2><Status tone={order.paymentStatus === 'not_configured' ? 'warm' : 'green'}>{order.paymentStatus === 'not_configured' ? 'Payment pending setup' : order.paymentStatus}</Status></div><p className="mt-2 text-sm text-muted-foreground">{new Date(order.createdAt).toLocaleDateString()} · {order.customerName}</p></div><p className="font-display text-2xl font-semibold">{formatMoney(order.total, order.currency)}</p></div><div className="mt-7 grid grid-cols-5 gap-1">{steps.map((step, index) => <div key={step} className="relative"><div className={cn('h-2 rounded-full', index <= current ? 'bg-primary' : 'bg-secondary')} /><p className={cn('mt-2 text-[10px] font-semibold uppercase tracking-[.08em]', index <= current ? 'text-primary' : 'text-muted-foreground')}>{step === 'pending_payment' ? 'Reserved' : step}</p></div>)}</div><div className="mt-6 divide-y divide-border rounded-2xl bg-secondary/55 px-4">{order.items.map((item) => <div key={item.productId} className="flex items-center justify-between py-3 text-sm"><span>{item.name} <span className="text-muted-foreground">× {item.quantity}</span></span><span className="font-semibold">{formatMoney(item.unitPrice * item.quantity, order.currency)}</span></div>)}</div><div className="mt-5 flex items-start gap-2 text-xs text-muted-foreground"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> {order.shippingAddress}</div></article>;
}

function Admin() {
  const profile = useGetProfile({ query: { queryKey: getGetProfileQueryKey(), retry: false } });
  const dashboard = useGetAdminDashboard({ query: { queryKey: getGetAdminDashboardQueryKey(), enabled: profile.data?.role === 'admin' } });
  const products = useListProducts(undefined, { query: { queryKey: getListProductsQueryKey(), enabled: profile.data?.role === 'admin' } });
  const adminOrders = useListAdminOrders({ query: { queryKey: getListAdminOrdersQueryKey(), enabled: profile.data?.role === 'admin' } });
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const updateOrder = useUpdateOrderStatus();
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [draft, setDraft] = useState({ name: '', category: 'Pantry', description: '', price: '', currency: 'USD', servingSize: '100 g', imageUrl: '', stock: '', calories: '0', protein: '0', carbs: '0', fat: '0', tags: '' });
  if (profile.isLoading) return <Shell><div className="mx-auto max-w-7xl px-4 py-12"><Loading /></div></Shell>;
  if (profile.error || profile.data?.role !== 'admin') return <Shell><div className="mx-auto max-w-7xl px-4 py-16"><AuthWall title="This shelf is for the Nourish team" copy="The admin overview is role-gated. If you should have access, sign in with your team account." /></div></Shell>;
  const saveProduct = () => createProduct.mutate({ data: { name: draft.name, category: draft.category, description: draft.description, price: Number(draft.price), currency: draft.currency.toUpperCase(), imageUrl: draft.imageUrl.trim() || null, servingSize: draft.servingSize, dietaryTags: draft.tags.split(',').map((x) => x.trim()).filter(Boolean), calories: Number(draft.calories), protein: Number(draft.protein), carbs: Number(draft.carbs), fat: Number(draft.fat), stock: Number(draft.stock), active: true } }, { onSuccess: () => { setShowAdd(false); qc.invalidateQueries({ queryKey: getListProductsQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() }); } });
  const stats: Array<[string, number | undefined, typeof Leaf]> = [['Active products', dashboard.data?.activeProducts, Leaf], ['Low stock', dashboard.data?.lowStockProducts, CircleAlert], ['Open orders', dashboard.data?.openOrders, Truck], ['Open inquiries', dashboard.data?.openInquiries, MessageCircle], ['Upcoming bookings', dashboard.data?.upcomingBookings, CalendarDays]];
  return (
    <Shell>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.17em] text-primary">Nourish operations</p>
            <h1 className="mt-3 font-display text-5xl font-semibold tracking-tight">The calm behind the shelf.</h1>
            <p className="mt-3 text-base text-muted-foreground">Keep products, stock, and fulfillment moving with clarity.</p>
          </div>
          <Button className="rounded-full" data-testid="button-add-product" onClick={() => setShowAdd(!showAdd)}>
            <Plus className="h-4 w-4" /> Add product
          </Button>
        </div>
        {showAdd && (
          <div className="mt-7 rounded-3xl border border-primary/20 bg-primary/5 p-6">
            <h2 className="font-display text-2xl font-semibold">Add to the shelf</h2>
            <p className="mt-1 text-sm text-muted-foreground">Nutrition values are per the serving size shown. Verify them against the package before publishing.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ['name', 'Product name'], ['category', 'Category'], ['description', 'Description'],
                ['price', 'Price'], ['currency', 'Currency code (e.g. USD)'], ['stock', 'Stock'],
                ['servingSize', 'Nutrition serving size'], ['imageUrl', 'Public image URL (optional)'],
                ['calories', 'Calories'], ['protein', 'Protein (g)'], ['carbs', 'Carbs (g)'],
                ['fat', 'Fat (g)'], ['tags', 'Dietary tags (comma separated)'],
              ].map(([key, label]) => (
                <Input
                  key={key}
                  data-testid={`input-new-${key}`}
                  placeholder={label}
                  value={draft[key as keyof typeof draft]}
                  type={key === 'price' ? 'number' : 'text'}
                  min={key === 'price' ? '0' : undefined}
                  step={key === 'price' ? 'any' : undefined}
                  onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
                />
              ))}
            </div>
            {createProduct.error && <p className="mt-3 text-sm text-destructive">The product could not be added. Check the price, currency, nutrition and stock values.</p>}
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" className="rounded-full" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button
                className="rounded-full"
                data-testid="button-save-product"
                disabled={createProduct.isPending || !draft.name || !draft.price || !draft.currency || !draft.servingSize}
                onClick={saveProduct}
              >
                {createProduct.isPending ? 'Adding…' : 'Add product'}
              </Button>
            </div>
          </div>
        )}
        <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {stats.map(([label, value, Icon]) => (
            <div key={label} className="rounded-3xl border border-border bg-card p-5 shadow-soft">
              <Icon className="h-5 w-5 text-primary" />
              <p className="mt-5 text-xs font-semibold uppercase tracking-[.12em] text-muted-foreground">{label}</p>
              <p className="mt-1 font-display text-4xl font-semibold">{value ?? '—'}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <section className="rounded-3xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[.14em] text-primary">Products & stock</p>
                <h2 className="mt-1 font-display text-2xl font-semibold">Shelf health</h2>
              </div>
              <ClipboardList className="h-5 w-5 text-primary" />
            </div>
            <div className="mt-5 space-y-2">
              {products.isLoading ? <Loading /> : products.data?.slice(0, 8).map((product) => (
                <div key={product.id} className="flex items-center gap-2 rounded-2xl border border-border/70 p-3">
                  <Image src={product.imageUrl} alt={product.name} className="h-11 w-11 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{product.name}</p>
                    <p className="text-xs text-muted-foreground">{product.category}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Decrease ${product.name} stock`}
                      data-testid={`button-decrease-stock-${product.id}`}
                      disabled={product.stock < 1 || updateProduct.isPending}
                      onClick={() => updateProduct.mutate(
                        { id: product.id, data: { stock: Math.max(0, product.stock - 1) } },
                        { onSuccess: () => { qc.invalidateQueries({ queryKey: getListProductsQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() }); } },
                      )}
                      className="grid h-7 w-7 place-items-center rounded-full border border-border disabled:opacity-40"
                    ><Minus className="h-3 w-3" /></button>
                    <span className={cn('min-w-14 text-center text-xs font-semibold', product.stock < 8 ? 'text-destructive' : 'text-primary')}>{product.stock} left</span>
                    <button
                      type="button"
                      aria-label={`Increase ${product.name} stock`}
                      data-testid={`button-increase-stock-${product.id}`}
                      disabled={updateProduct.isPending}
                      onClick={() => updateProduct.mutate(
                        { id: product.id, data: { stock: product.stock + 1 } },
                        { onSuccess: () => { qc.invalidateQueries({ queryKey: getListProductsQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() }); } },
                      )}
                      className="grid h-7 w-7 place-items-center rounded-full border border-border disabled:opacity-40"
                    ><Plus className="h-3 w-3" /></button>
                  </div>
                  <button
                    type="button"
                    data-testid={`button-toggle-product-${product.id}`}
                    title={product.active ? 'Archive product' : 'Activate product'}
                    aria-label={product.active ? `Archive ${product.name}` : `Activate ${product.name}`}
                    onClick={() => updateProduct.mutate(
                      { id: product.id, data: { active: !product.active } },
                      { onSuccess: () => { qc.invalidateQueries({ queryKey: getListProductsQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() }); } },
                    )}
                    className="rounded-full p-2 text-muted-foreground hover:bg-secondary"
                  >
                    {product.active ? <Check className="h-4 w-4 text-primary" /> : <X className="h-4 w-4 text-destructive" />}
                  </button>
                </div>
              ))}
            </div>
          </section>
          <section className="rounded-3xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[.14em] text-primary">Fulfillment</p>
                <h2 className="mt-1 font-display text-2xl font-semibold">Recent orders</h2>
              </div>
              <Truck className="h-5 w-5 text-primary" />
            </div>
            <div className="mt-5 space-y-2">
              {adminOrders.isLoading ? <Loading /> : adminOrders.data?.slice(0, 8).map((order) => (
                <div key={order.id} className="flex items-center gap-3 rounded-2xl border border-border/70 p-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-xs font-bold">#{order.id}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{order.customerName}</p>
                    <p className="text-xs text-muted-foreground">{formatMoney(order.total, order.currency)}</p>
                  </div>
                  <select
                    data-testid={`select-order-status-${order.id}`}
                    className="rounded-xl border border-border bg-background px-2 py-2 text-xs"
                    value={order.status}
                    onChange={(event) => updateOrder.mutate(
                      { id: order.id, data: { status: event.target.value as 'pending_payment' | 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled' } },
                      { onSuccess: () => { qc.invalidateQueries({ queryKey: getListAdminOrdersQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() }); } },
                    )}
                  >
                    <option value="pending_payment">Reserved</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="preparing">Preparing</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </Shell>
  );
}

function BrandedAuth({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  return (
    <div className="grain flex min-h-[100dvh] items-center justify-center bg-secondary/50 px-4 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[32px] border border-border bg-card shadow-lift md:grid-cols-[.8fr_1.2fr]">
        <div className="hidden bg-primary p-10 text-primary-foreground md:block">
          <Logo />
          <div className="mt-24 max-w-xs">
            <p className="text-xs font-semibold uppercase tracking-[.16em] text-primary-foreground/65">Nourish Hub</p>
            <h1 className="mt-4 font-display text-5xl font-semibold leading-none">A calmer place to begin.</h1>
            <p className="mt-5 text-sm leading-6 text-primary-foreground/75">A thoughtful pantry, practical recipes, and a nutritionist when you want a second voice.</p>
          </div>
          <div className="mt-20 flex items-center gap-2 text-xs text-primary-foreground/65"><Leaf className="h-4 w-4" /> Everyday nourishment.</div>
        </div>
        <div className="p-6 sm:p-12">
          <div className="mb-8 flex md:hidden"><Logo /></div>
          <div className="mx-auto max-w-md">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[.16em] text-primary">Secure account access</p>
            {mode === 'sign-in'
              ? <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
              : <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />}
            <div className="mt-6 rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2 font-semibold text-foreground"><ShieldCheck className="h-4 w-4 text-primary" /> Your information stays yours</div>
              <p className="mt-2 leading-5">Your profile details support your Nourish experience. Your account is managed securely.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AppRouter() {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}><Switch><Route path="/" component={Home} /><Route path="/shelf" component={ShelfPage} /><Route path="/recipes" component={RecipesPage} /><Route path="/recipes/:id" component={RecipeDetail} /><Route path="/consultations" component={Consultations} /><Route path="/account" component={Account} /><Route path="/orders" component={Orders} /><Route path="/admin" component={Admin} /><Route path="/sign-in/*?" component={() => <BrandedAuth mode="sign-in" />} /><Route path="/sign-up/*?" component={() => <BrandedAuth mode="sign-up" />} /><Route component={NotFound} /></Switch></ErrorBoundary>;
}

function AuthSessionSync() {
  const { user } = useUser();
  const userId = user?.id ?? null;
  const previousUserId = useRef<string | null | undefined>(undefined);
  const qc = useQueryClient();
  useEffect(() => {
    if (previousUserId.current !== undefined && previousUserId.current !== userId) {
      qc.clear();
    }
    previousUserId.current = userId;
  }, [qc, userId]);
  return null;
}

function ClerkRoutes() {
  const [, setLocation] = useLocation();
  const stripBase = (path: string) => basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || '/'
    : path;
  return <ClerkProvider
    publishableKey={clerkPubKey}
    proxyUrl={clerkProxyUrl}
    appearance={clerkAppearance}
    signInUrl={`${basePath}/sign-in`}
    signUpUrl={`${basePath}/sign-up`}
    localization={{
      signIn: { start: { title: 'Welcome back', subtitle: 'Sign in to your Nourish account' } },
      signUp: { start: { title: 'Create your account', subtitle: 'Make room for better habits' } },
    }}
    routerPush={(to) => setLocation(stripBase(to))}
    routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
  >
    <QueryClientProvider client={queryClient}>
      <CartContext>
        <AuthSessionSync />
        <AppRouter />
      </CartContext>
    </QueryClientProvider>
  </ClerkProvider>;
}

export default function App() {
  return <WouterRouter base={basePath}><ClerkRoutes /></WouterRouter>;
}
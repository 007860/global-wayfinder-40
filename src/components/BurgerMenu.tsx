import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import { Button } from './ui/button';
import { LazyServiceModal } from './LazyServiceModal';
import { BrandLogo } from './BrandLogo';
import type { ServiceKey } from './ServicePills';

export function BurgerMenu() {
  const [open, setOpen] = useState(false);
  const [service, setService] = useState<{ key: ServiceKey; label: string } | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);

  // Minor 24: Escape or a tap outside the header closes the mobile menu.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <>
      <header className="portal-nav" ref={headerRef}>
        <Link to="/" className="brand-lockup" aria-label="AL BAHR HORIZON TRAVELS AND CONSULTANTS — Home">
          <BrandLogo />
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="mobile-menu-toggle"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="main-navigation"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </Button>
        <nav id="main-navigation" className={open ? 'nav-links is-open' : 'nav-links'} aria-label="Main navigation">
          <Link to="/" onClick={close}>Home</Link>
          <Link to="/about" onClick={close}>About Us</Link>
          <Link to="/umrah-packages" onClick={close}>Umrah Packages</Link>
          <Link to="/medical-appointments" onClick={close}>Medical Appointments</Link>
          <Link to="/jobs" onClick={close}>Jobs Abroad</Link>
          <Button variant="ghost" onClick={() => { setService({ key: 'visa', label: 'Visa Services' }); close(); }}>
            Visa Services
          </Button>
          <Link to="/b2b" onClick={close}>B2B Partner Portal</Link>
          <Button asChild>
            <Link to="/contact" onClick={close}>Contact Us <ArrowUpRight /></Link>
          </Button>
        </nav>
      </header>
      <LazyServiceModal service={service} onClose={() => setService(null)} />
    </>
  );
}

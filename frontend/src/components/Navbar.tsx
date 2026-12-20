import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { logout } from '@/api/auth';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { label: 'Dashboard', to: '/' },
  { label: 'All Jobs',  to: '/jobs' },
  { label: 'Companies', to: '/companies' },
  { label: 'Interviews', to: '/interviews' },
  { label: 'Profile', to: '/profile' },
  { label: 'Settings', to: '/settings' },
];

interface NavbarProps {
  /** Whether sign-in is enabled, in which case a sign-out button is shown. */
  authEnabled: boolean;
  onSignedOut: () => void;
}

export default function Navbar({ authEnabled, onSignedOut }: NavbarProps) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function signOut() {
    await logout().catch(() => undefined);
    onSignedOut();
  }

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/85 backdrop-blur-sm backdrop-saturate-[140%]">
      <div className="mx-auto flex max-w-[1180px] items-center gap-9 px-8 py-[14px] max-md:px-4 max-md:py-2.5">

        {/* Brand */}
        <NavLink to="/" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 text-[15px] font-semibold tracking-[-0.01em] text-foreground no-underline">
          <div className="grid size-[22px] shrink-0 place-items-center rounded-[6px] bg-foreground font-mono text-[12px] font-medium text-background">
            M
          </div>
          <span>MyCareerTrack</span>
        </NavLink>

        {/* Nav links */}
        <nav
          id="main-menu"
          className={cn(
            'flex items-center gap-1 max-lg:absolute max-lg:inset-x-0 max-lg:top-full max-lg:flex-col max-lg:items-stretch max-lg:border-b max-lg:border-border max-lg:bg-background max-lg:p-3 max-lg:shadow-lg',
            !menuOpen && 'max-lg:hidden',
          )}
        >
          {NAV_LINKS.map(({ label, to }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `rounded-lg px-3 py-[7px] text-[13.5px] transition-colors no-underline max-lg:py-3 max-lg:text-[15px] ${
                  isActive
                    ? 'bg-foreground/5 text-foreground font-medium'
                    : 'text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Right side */}
        <div className="ml-auto flex items-center gap-2.5">
          {authEnabled && (
            <button
              type="button"
              onClick={signOut}
              className="cursor-pointer rounded-lg px-3 py-[7px] text-[13.5px] text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
            >
              Sign out
            </button>
          )}
          {/* New application */}
          <Button onClick={() => { setMenuOpen(false); navigate('/jobs/new'); }} className="gap-[7px] rounded-[9px] px-[14px] text-[13.5px] max-sm:size-9 max-sm:px-0">
            <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M8 3v10M3 8h10" />
            </svg>
            <span className="max-sm:sr-only">New application</span>
          </Button>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Menu"
            aria-expanded={menuOpen}
            aria-controls="main-menu"
            className="grid size-10 cursor-pointer place-items-center rounded-lg text-foreground transition-colors hover:bg-foreground/5 lg:hidden"
          >
            <svg className="size-5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d={menuOpen ? 'M4 4l8 8M12 4l-8 8' : 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11'} />
            </svg>
          </button>
        </div>

      </div>
    </header>
  );
}

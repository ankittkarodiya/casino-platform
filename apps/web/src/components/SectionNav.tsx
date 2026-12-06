import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon, { type IconName } from './Icon';

export interface NavItem {
  id: string; // matches the id of a <section> on the page
  label: string;
  icon: IconName;
  to?: string; // if set, this item goes to another page instead of scrolling
}

// One component, two looks: a sticky sidebar on desktop and a bottom tab bar on phones (CSS decides)
export default function SectionNav({ items, title }: { items: NavItem[]; title: string }) {
  const [active, setActive] = useState(items.find((i) => !i.to)?.id ?? '');

  // Scroll-spy: highlight the section that is currently near the top of the screen
  useEffect(() => {
    const els = items
      .filter((i) => !i.to)
      .map((i) => document.getElementById(i.id))
      .filter((el): el is HTMLElement => el !== null);
    if (els.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) setActive(visible[0].target.id);
      },
      { rootMargin: '-90px 0px -55% 0px' },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  function go(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActive(id);
  }

  return (
    <nav className="sectionnav" aria-label={title}>
      <div className="nav-title">{title}</div>
      {items.map((item) =>
        item.to ? (
          <Link key={item.id} to={item.to} className="navitem">
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        ) : (
          <button
            key={item.id}
            type="button"
            className={active === item.id ? 'navitem on' : 'navitem'}
            onClick={() => go(item.id)}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </button>
        ),
      )}
    </nav>
  );
}
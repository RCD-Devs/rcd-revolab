"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useDropdownTransition } from "@/hooks/use-dropdown-transition";
import styles from "./header-mobile-menu.module.css";

const navItems = [
  { id: "inicio", label: "Inicio", icon: "/icons/nav-home.svg", href: "/home" },
  {
    id: "explorar",
    label: "Explorar Cursos",
    icon: "/icons/nav-explore.svg",
    href: "/cursos",
  },
  { id: "rutas", label: "Rutas de Aprendizaje", icon: "/icons/nav-explore.svg", href: "/rutas" },
  { id: "aprendizajes", label: "Mis Aprendizajes", icon: "/icons/nav-learning.svg", href: "/perfil" },
  {
    id: "certificados",
    label: "Certificados",
    icon: "/icons/nav-certificate.svg",
    href: "/perfil?tab=certificados",
  },
];

const adminNavItem = {
  id: "admin",
  label: "Panel Admin",
  icon: "/icons/admin-stat-chart.svg",
  href: "/admin",
};

const instructorNavItem = {
  id: "instructor",
  label: "Panel Instructor",
  icon: "/icons/admin-stat-courses.svg",
  href: "/instructor",
};

export default function HeaderMobileMenu() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const { isRendered, isVisible, handleTransitionEnd } =
    useDropdownTransition(isOpen);

  const roleNavItems = {
    ADMIN: [adminNavItem],
    INSTRUCTOR: [instructorNavItem],
  };
  const items = [...navItems, ...(roleNavItems[session?.user?.role] ?? [])];

  const close = () => setIsOpen(false);

  useEffect(() => {
    if (!isRendered) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") close();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isRendered]);

  return (
    <div className={styles.root}>
      <button
        type="button"
        className={styles.trigger}
        aria-label="Abrir menú"
        aria-expanded={isOpen}
        aria-controls="mobile-menu-drawer"
        onClick={() => setIsOpen(true)}
      >
        <Image src="/icons/menu.svg" alt="" width={20} height={20} />
      </button>

      {isRendered && (
        <div
          className={`${styles.overlay} ${isVisible ? styles.overlayVisible : ""}`}
          onClick={close}
          onTransitionEnd={handleTransitionEnd}
        >
          <aside
            id="mobile-menu-drawer"
            className={`${styles.drawer} ${isVisible ? styles.drawerVisible : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label="Menú de navegación"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.head}>
              <div className={styles.topRow}>
                <span className={styles.logo}>
                  <span className={styles.logoRevo}>R E V O</span>
                  <Image
                    src="/icons/logo-flask.svg"
                    alt=""
                    width={22}
                    height={22}
                    className={styles.logoFlask}
                  />
                  <span className={styles.logoLab}>L A B</span>
                </span>
                <button
                  type="button"
                  className={styles.closeButton}
                  aria-label="Cerrar menú"
                  onClick={close}
                >
                  <Image src="/icons/close.svg" alt="" width={20} height={20} />
                </button>
              </div>

              <Link href="/perfil" className={styles.profile} onClick={close}>
                <span className={styles.avatar}>
                  <Image src="/icons/nav-user.svg" alt="" width={20} height={20} />
                </span>
                <span className={styles.profileText}>
                  <span className={styles.profileName}>{session?.user?.name ?? ""}</span>
                  <span className={styles.profileRole}>Perfil</span>
                </span>
              </Link>
            </div>

            <nav className={styles.nav} aria-label="Navegación">
              <p className={styles.sectionTitle}>Navegación</p>

              {items.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`${styles.item} ${pathname === item.href ? styles.itemActive : ""}`}
                  aria-current={pathname === item.href ? "page" : undefined}
                  onClick={close}
                >
                  <Image src={item.icon} alt="" width={20} height={20} />
                  <span>{item.label}</span>
                </Link>
              ))}

              <span className={styles.divider} aria-hidden="true" />

              <p className={styles.sectionTitle}>Cuenta</p>

              <button
                type="button"
                className={`${styles.item} ${styles.itemDanger}`}
                onClick={() => {
                  close();
                  signOut({ callbackUrl: "/login" });
                }}
              >
                <Image src="/icons/nav-logout.svg" alt="" width={20} height={20} />
                <span>Cerrar sesión</span>
              </button>
            </nav>
          </aside>
        </div>
      )}
    </div>
  );
}

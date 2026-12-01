import { useEffect, useState } from "react";

export function useDropdownTransition(isOpen) {
  const [isRendered, setIsRendered] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  // Al abrir se monta; al cerrar se oculta (y se desmonta al terminar la
  // transicion). Se ajusta durante el render en vez de en un effect.
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) setIsRendered(true);
    else setIsVisible(false);
  }

  useEffect(() => {
    if (!isOpen) return;

    let outerFrame = 0;
    let innerFrame = 0;

    outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => {
        setIsVisible(true);
      });
    });

    return () => {
      cancelAnimationFrame(outerFrame);
      cancelAnimationFrame(innerFrame);
    };
  }, [isOpen]);

  const handleTransitionEnd = (event) => {
    if (event.propertyName !== "opacity" || isOpen) return;
    setIsRendered(false);
  };

  return { isRendered, isVisible, handleTransitionEnd };
}

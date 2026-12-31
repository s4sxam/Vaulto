import React from 'react';

interface SmoothAccordionProps {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Zero-jump height & opacity accordion using CSS grid-template-rows transition.
 */
export const SmoothAccordion: React.FC<SmoothAccordionProps> = ({
  open,
  children,
  className = '',
}) => {
  return (
    <div
      className={`accordion-grid ${open ? 'is-open' : ''} ${className}`}
      aria-hidden={!open}
    >
      <div className="accordion-inner">{children}</div>
    </div>
  );
};

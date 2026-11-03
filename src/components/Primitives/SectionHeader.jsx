import React from 'react';

/**
 * EOSS Layer 2: Unified SectionHeader typography primitive.
 * Renders compact, uppercase, bold headings for section titles across C1 & C3 columns.
 * 
 * - Default tag: h2 (semantic heading)
 * - Supports alternate tag via `as` prop (e.g., h3 for DatasetLibrary scope)
 * - Fixed typography: text-xs, font-bold, uppercase, tracking-widest
 * - Preserves children (text content, nested Tooltip, etc.)
 */
export function SectionHeader({
  as = 'h2',
  className = '',
  children,
  ...rest
}) {
  const Component = as;
  const baseClasses = 'text-xs font-bold uppercase tracking-widest text-[var(--text-main)]';
  
  return (
    <Component className={`${baseClasses} ${className}`} {...rest}>
      {children}
    </Component>
  );
}

export default SectionHeader;

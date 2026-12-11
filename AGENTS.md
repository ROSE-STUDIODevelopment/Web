# Website Development Instructions (GitHub Copilot)

## 1. Project Context & Stack
- **Framework / Languages:** React 19, TypeScript, Vite 8, Tailwind CSS 4
- **Package Manager:** Bun (`bun.lock`)
- **Key Commands:**
  - Dev server: `bun run dev`
  - Build: `bun run build`
  - Lint: `bun run lint`

## 2. Web Design & UI Standards
- **Mobile-First & Responsive:** Build all layouts mobile-first. Ensure every page and component adapts cleanly across mobile (`375px`), tablet (`768px`), and desktop (`1280px+`) without horizontal overflow.
- **Visual Polish & Hierarchy:** Use consistent spacing, clear typography scale, strong color contrast (WCAG AA compliant), and smooth hover/focus states on interactive elements.
- **No Generic Placeholders:** Write realistic, context-relevant copy instead of "Lorem ipsum" unless explicitly requested.

## 3. Code Architecture & Best Practices
- **Semantic HTML:** Always use proper semantic tags (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`), and a single `<h1>` per page.
- **Accessibility (a11y):** Include descriptive `alt` text on all images, proper `<label>` tags on form inputs, keyboard navigation support, and `aria-label` on icon-only buttons.
- **Reusable Components:** Keep files modular and single-purpose. Extract repeated UI elements (buttons, cards, modals, navbars) into reusable components or CSS utility classes.
- **Performance:** Use lazy loading (`loading="lazy"`) for below-the-fold images, set explicit image dimensions to prevent layout shift, and avoid adding heavy third-party libraries unless necessary.

## 4. Copilot Agent Workflow Rules
- **Plan Before Editing:** For multi-file features or new pages, briefly outline the files you will create or update before writing code.
- **Preserve Working Code:** Do not delete, rename, or restyle existing working sections unless asked.
- **Verify Before Finishing:** Check for syntax, CSS, or TypeScript errors and run the build/linter command if available before completing a task.

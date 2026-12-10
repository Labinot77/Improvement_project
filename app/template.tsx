// Switching sections: the page area fades in quickly (template.tsx re-mounts on every
// navigation). CSS, not JavaScript, so a page that streams in from the server is visible
// before the app has loaded; opacity only, so nothing moves. Instant with reduced motion.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}

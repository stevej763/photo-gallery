export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="page pt-12 pb-16 text-small text-muted">
        <p>&copy; {new Date().getFullYear()} Steve Jones. All rights reserved.</p>
      </div>
    </footer>
  );
}

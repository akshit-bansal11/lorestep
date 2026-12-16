/** First focusable element on a page: jumps past the header to the `<main id="main">`. */
export default function SkipLink() {
  return (
    <a
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink"
      href="#main"
    >
      Skip to content
    </a>
  );
}

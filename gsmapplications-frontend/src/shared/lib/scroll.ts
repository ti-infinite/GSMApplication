/** Scroll the dashboard's content pane back to the top. The shell's `<main>` is the scroll
 *  container (not the window), so `window.scrollTo` alone does nothing inside a module. */
export function scrollToTop(): void {
  const main = document.querySelector('main')
  if (main && main.scrollHeight > main.clientHeight) main.scrollTo(0, 0)
  else window.scrollTo(0, 0)
}

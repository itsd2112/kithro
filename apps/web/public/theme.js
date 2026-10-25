// Apply the saved preference before the app paints, avoiding a light flash in dark mode.
(() => {
  let preference = 'system';
  try {
    const saved = localStorage.getItem('aaspaas.theme');
    if (saved === 'light' || saved === 'dark') preference = saved;
  } catch {
    /* Theme switching still works when browser storage is unavailable. */
  }
  const theme =
    preference === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : preference;
  document.documentElement.dataset.themePreference = preference;
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#211f23' : '#faf9f6');
})();

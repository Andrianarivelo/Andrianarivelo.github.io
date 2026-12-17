// The downloadable library is also the single source for the clipboard.
(async () => {
  const response = await fetch('/andrianarivelo.bib');
  if (!response.ok) return;
  const entries = (await response.text()).trim().split(/\n\s*\n(?=@)/);
  const french = document.documentElement.lang === 'fr';
  const notice = document.getElementById('cite-result');
  for (const button of document.querySelectorAll('[data-cite]')) {
    const entry = entries[button.dataset.cite];
    if (!entry || !entry.toLowerCase().includes(button.closest('li').querySelector('a').href.toLowerCase().split('doi.org/')[1])) continue;
    button.hidden = false;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(entry);
        notice.textContent = button.textContent = french ? 'BibTeX copié' : 'BibTeX copied';
        setTimeout(() => {
          notice.textContent = '';
          button.textContent = french ? 'Citer' : 'Cite';
        },2200);
      } catch {
        let field = button.parentNode.querySelector('textarea');
        if (!field) {
          field = document.createElement('textarea');
          field.setAttribute('aria-label', french ? 'Référence BibTeX à copier' : 'BibTeX to copy');
          field.readOnly = true;
          field.value = entry;
          button.parentNode.append(field);
        }
        field.focus();
        field.select();
      }
    });
  }
})().catch(() => { /* The full bibliography remains a normal download. */ });

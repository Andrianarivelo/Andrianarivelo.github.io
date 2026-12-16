// The first story used to live at /blog/. Preserve its section links.
function oldStory() {
  if (location.hash && location.hash !== '#research') location.replace('empathy.html' + location.hash);
}
oldStory();
window.addEventListener('hashchange', oldStory);
